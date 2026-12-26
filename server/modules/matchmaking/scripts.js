/**
 * Mọi thay đổi của hàng đợi nằm trong các script này. Redis chạy từng script liền một mạch, nên một người không thể
 * bị ghép vào hai trận dù có bao nhiêu yêu cầu hay bao nhiêu server cùng lúc.
 *
 *   mm:queue:<hàng đợi>  ZSET  người đang chờ, xếp theo điểm
 *   mm:ticket:<người>    HASH  { pool, rating, joinedAt, avoid, offline? }, tự hết hạn
 *   mm:player:<người>    mã trận người này đang ở trong
 *   mm:match:<mã trận>   HASH  { pool, status: waiting | playing, first, second, deadline, <người>:rating|joinedAt|avoid|ready }
 *   mm:deadlines         ZSET  trận đang đợi hai bên vào, xếp theo hạn chót
 *   mm:last:<người>      đối thủ gần nhất
 *   mm:turns:<game>:<người>  số lần đi trước trừ số lần đi sau
 *
 * Tên khóa được ghép trong script nên không dùng được với Redis Cluster.
 */
const COMMON = `
local MATCH_TTL = 10800
local function dequeue(id)
    local pool = redis.call('HGET', 'mm:ticket:' .. id, 'pool')
    redis.call('DEL', 'mm:ticket:' .. id)
    if pool then redis.call('ZREM', 'mm:queue:' .. pool, id) end
    return pool
end
local function enqueue(id, pool, rating, joinedAt, avoid, ttl)
    dequeue(id)
    redis.call('HSET', 'mm:ticket:' .. id, 'pool', pool, 'rating', rating, 'joinedAt', joinedAt, 'avoid', avoid)
    redis.call('EXPIRE', 'mm:ticket:' .. id, ttl)
    redis.call('ZADD', 'mm:queue:' .. pool, rating, id)
end
local function matchOf(id)
    local match = redis.call('GET', 'mm:player:' .. id)
    if match and redis.call('EXISTS', 'mm:match:' .. match) == 1 then return match end
    return false
end
-- Xóa trận. Người nào keep(id) đúng thì về lại hàng đợi với thời gian chờ cũ. Trả về { người, 'searching' | 'idle', ... }
local function close(match, ttl, keep)
    local key = 'mm:match:' .. match
    local info = redis.call('HMGET', key, 'pool', 'first', 'second')
    local outcome = {}
    for i = 2, 3 do
        local id = info[i]
        redis.call('DEL', 'mm:player:' .. id)
        outcome[#outcome + 1] = id
        if keep(id) then
            local ticket = redis.call('HMGET', key, id .. ':rating', id .. ':joinedAt', id .. ':avoid')
            enqueue(id, info[1], ticket[1], ticket[2], ticket[3], ttl)
            outcome[#outcome + 1] = 'searching'
        else
            outcome[#outcome + 1] = 'idle'
        end
    end
    redis.call('DEL', key)
    redis.call('ZREM', 'mm:deadlines', match)
    return outcome
end
`;

/** ARGV: người, hàng đợi, điểm, lúc vào, danh sách chặn, hạn vé. Đang ở trong trận thì trả 0. */
export const JOIN = `${COMMON}
local id, pool = ARGV[1], ARGV[2]
if matchOf(id) then return 0 end
-- Bấm lại ở tab khác thì giữ nguyên chỗ đang chờ
if redis.call('HGET', 'mm:ticket:' .. id, 'pool') == pool then return 1 end
enqueue(id, pool, ARGV[3], ARGV[4], ARGV[5], ARGV[6])
return 1`;

/**
 * Ghép mọi cặp ghép được trong một hàng đợi, người chờ lâu nhất được chọn trước.
 * ARGV: hàng đợi, bây giờ, hạn vào trận, base, perSec, max, tránh gặp lại (ms), tiền tố mã trận, số ngẫu nhiên.
 * Trả về { người, người, ... } của các cặp vừa ghép.
 */
export const PAIR = `${COMMON}
local pool, now, readyMs = ARGV[1], tonumber(ARGV[2]), tonumber(ARGV[3])
local base, perSec, max, rematchMs = tonumber(ARGV[4]), tonumber(ARGV[5]), tonumber(ARGV[6]), tonumber(ARGV[7])
local game = string.match(pool, '^[^:]+')

local waiting = {}
for _, id in ipairs(redis.call('ZRANGE', 'mm:queue:' .. pool, 0, -1)) do
    local ticket = redis.call('HMGET', 'mm:ticket:' .. id, 'pool', 'rating', 'joinedAt', 'avoid', 'offline')
    if ticket[1] ~= pool then
        redis.call('ZREM', 'mm:queue:' .. pool, id)
    elseif not ticket[5] then
        local joinedAt = tonumber(ticket[3])
        local waited = math.max(now - joinedAt, 0)
        waiting[#waiting + 1] = {
            id = id, rating = tonumber(ticket[2]), joinedAt = joinedAt, joined = ticket[3], avoid = ticket[4], waited = waited,
            window = math.min(base + perSec * waited / 1000, max), last = redis.call('GET', 'mm:last:' .. id)
        }
    end
end

local function fits(a, b)
    if b.used or math.abs(a.rating - b.rating) > math.min(a.window, b.window) then return false end
    if string.find(a.avoid, b.id, 1, true) or string.find(b.avoid, a.id, 1, true) then return false end
    local isRematch = a.last == b.id or b.last == a.id
    return not isRematch or math.max(a.waited, b.waited) >= rematchMs
end

local order = {}
for i = 1, #waiting do order[i] = i end
table.sort(order, function(a, b)
    if waiting[a].joinedAt ~= waiting[b].joinedAt then return waiting[a].joinedAt < waiting[b].joinedAt end
    return a < b
end)

local paired = {}
for _, i in ipairs(order) do
    local me = waiting[i]
    if not me.used then
        -- Danh sách đã xếp theo điểm nên đi dần ra hai phía, gặp người hợp đầu tiên là người gần điểm nhất
        local low, high, rival = i - 1, i + 1, nil
        while not rival do
            local down = waiting[low] and me.rating - waiting[low].rating or math.huge
            local up = waiting[high] and waiting[high].rating - me.rating or math.huge
            if math.min(down, up) > me.window then break end
            local other
            if down <= up then other = waiting[low]; low = low - 1 else other = waiting[high]; high = high + 1 end
            if fits(me, other) then rival = other end
        end
        if rival then
            me.used, rival.used = true, true
            local mine = tonumber(redis.call('GET', 'mm:turns:' .. game .. ':' .. me.id) or 0)
            local theirs = tonumber(redis.call('GET', 'mm:turns:' .. game .. ':' .. rival.id) or 0)
            local isMeFirst = mine < theirs or (mine == theirs and (tonumber(ARGV[9]) + #paired / 2) % 2 == 0)
            local first, second = me, rival
            if not isMeFirst then first, second = rival, me end

            local match = ARGV[8] .. (#paired / 2)
            local key = 'mm:match:' .. match
            redis.call('HSET', key, 'pool', pool, 'status', 'waiting', 'first', first.id, 'second', second.id, 'deadline', now + readyMs)
            for _, player in ipairs({ first, second }) do
                redis.call('HSET', key, player.id .. ':rating', player.rating, player.id .. ':joinedAt', player.joined, player.id .. ':avoid', player.avoid)
                redis.call('SET', 'mm:player:' .. player.id, match, 'EX', MATCH_TTL)
                dequeue(player.id)
            end
            redis.call('EXPIRE', key, MATCH_TTL)
            redis.call('ZADD', 'mm:deadlines', now + readyMs, match)
            redis.call('SET', 'mm:last:' .. me.id, rival.id, 'EX', 600)
            redis.call('SET', 'mm:last:' .. rival.id, me.id, 'EX', 600)
            paired[#paired + 1] = me.id
            paired[#paired + 1] = rival.id
        end
    end
end
return paired`;

/** ARGV: người, mã trận. Trả về 1 nếu đây là người thứ hai và trận bắt đầu, 0 nếu chưa, -1 nếu không ở trong trận này. */
export const READY = `${COMMON}
local id, match = ARGV[1], ARGV[2]
if matchOf(id) ~= match then return -1 end
local key = 'mm:match:' .. match
redis.call('HSET', key, id .. ':ready', 1)
local info = redis.call('HMGET', key, 'status', 'first', 'second', 'pool')
if info[1] ~= 'waiting' then return 0 end
if redis.call('HEXISTS', key, info[2] .. ':ready') == 0 or redis.call('HEXISTS', key, info[3] .. ':ready') == 0 then return 0 end
redis.call('HSET', key, 'status', 'playing')
redis.call('ZREM', 'mm:deadlines', match)
local game = string.match(info[4], '^[^:]+')
for i, change in ipairs({ 1, -1 }) do
    local turns = 'mm:turns:' .. game .. ':' .. info[i + 1]
    redis.call('INCRBY', turns, change)
    redis.call('EXPIRE', turns, 2592000)
end
return 1`;

/**
 * Thôi tìm trận. ARGV: người, hạn vé. Nếu vừa kịp được ghép mà trận chưa bắt đầu thì hủy luôn, đối thủ về lại hàng đợi.
 * Trả về các người bị ảnh hưởng.
 */
export const LEAVE_QUEUE = `${COMMON}
local id = ARGV[1]
dequeue(id)
local match = matchOf(id)
if not match or redis.call('HGET', 'mm:match:' .. match, 'status') ~= 'waiting' then return {} end
return close(match, ARGV[2], function(other) return other ~= id end)`;

/** Trận đã chơi xong, cả hai được tự do. ARGV: mã trận. */
export const END_MATCH = `${COMMON}
if redis.call('HGET', 'mm:match:' .. ARGV[1], 'status') ~= 'playing' then return {} end
return close(ARGV[1], 0, function() return false end)`;

/** Hủy các trận quá hạn. ARGV: bây giờ, hạn vé. Ai đã vào thì về lại hàng đợi, ai không vào thì thôi. */
export const SWEEP = `${COMMON}
local outcome = {}
for _, match in ipairs(redis.call('ZRANGEBYSCORE', 'mm:deadlines', '-inf', ARGV[1])) do
    local key = 'mm:match:' .. match
    if redis.call('EXISTS', key) == 1 then
        local closed = close(match, ARGV[2], function(id) return redis.call('HEXISTS', key, id .. ':ready') == 1 end)
        for _, value in ipairs(closed) do outcome[#outcome + 1] = value end
    else
        redis.call('ZREM', 'mm:deadlines', match)
    end
end
return outcome`;

/** Kết nối lại trong lúc giữ chỗ: chờ tiếp như chưa có gì. ARGV: người, hạn vé. */
export const RESUME = `
if redis.call('EXISTS', 'mm:ticket:' .. ARGV[1]) == 0 then return 0 end
redis.call('HDEL', 'mm:ticket:' .. ARGV[1], 'offline')
return redis.call('EXPIRE', 'mm:ticket:' .. ARGV[1], ARGV[2])`;

/** Mất kết nối: thôi ghép với người này, và chỉ giữ chỗ thêm một lát. ARGV: người, thời gian giữ chỗ. */
export const PAUSE = `
if redis.call('EXISTS', 'mm:ticket:' .. ARGV[1]) == 0 then return 0 end
redis.call('HSET', 'mm:ticket:' .. ARGV[1], 'offline', 1)
return redis.call('EXPIRE', 'mm:ticket:' .. ARGV[1], ARGV[2])`;
