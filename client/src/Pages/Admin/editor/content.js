import { sized } from '../../../lib/article'

/**
 * Đổi qua lại giữa các khối nội dung và DOM của khung soạn. Trình duyệt sinh ra HTML đủ kiểu khi gõ và dán,
 * nên lúc đọc ra chỉ lấy những gì bài viết hỗ trợ: đoạn văn, hai cỡ tiêu đề, trích dẫn, danh sách, ảnh, đậm, nghiêng, liên kết.
 */
const SKIP = ['STYLE', 'SCRIPT', 'HEAD', 'META', 'TITLE', 'LINK', 'TEMPLATE', 'BUTTON', 'IMG']
const BLOCKS = 'p,div,h1,h2,h3,h4,h5,h6,blockquote,ul,ol,li,figure,pre,table,tr,td,th,section,article,header,footer,main,aside,hr'
const HEADINGS = { H1: 'h2', H2: 'h2', H3: 'h3', H4: 'h3', H5: 'h3', H6: 'h3' }
const TAGS = { p: 'p', h2: 'h2', h3: 'h3', quote: 'blockquote' }

/** Trả về liên kết dùng được, hoặc null. Gõ thiếu "https://" thì tự thêm. */
export const cleanLink = (input) => {
    const text = (input ?? '').trim()
    if (!text) return null
    if (/^\/(?![/\\])/.test(text)) return text
    const full = /^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`
    try {
        const { protocol, username, password, hostname, href } = new URL(full)
        return ['http:', 'https:'].includes(protocol) && !username && !password && /[.]|^localhost$/.test(hostname) ? href : null
    } catch {
        return null
    }
}

const same = (a, b) => a.bold === b.bold && a.italic === b.italic && a.href === b.href

/** Gộp các đoạn chữ cùng kiểu, bỏ khoảng trắng thừa ở hai đầu. */
const tidy = (spans) => {
    const list = []
    for (const span of spans) {
        const last = list.at(-1)
        if (!span.text) continue
        if (last && same(last, span)) last.text += span.text
        else list.push({ ...span })
    }
    while (list.length && !(list[0].text = list[0].text.trimStart())) list.shift()
    while (list.length && !(list.at(-1).text = list.at(-1).text.trimEnd())) list.pop()
    return list
}

const styleOf = (node, style) => {
    const next = { ...style }
    const { fontWeight, fontStyle } = node.style ?? {}
    if (['B', 'STRONG'].includes(node.tagName)) next.bold = true
    if (['I', 'EM'].includes(node.tagName)) next.italic = true
    // Google Docs bọc cả bài trong <b style="font-weight:normal">
    if (fontWeight) { if (fontWeight === 'bold' || Number(fontWeight) >= 600) next.bold = true; else delete next.bold }
    if (fontStyle) { if (fontStyle === 'italic') next.italic = true; else delete next.italic }
    const href = node.tagName === 'A' && cleanLink(node.getAttribute('href'))
    if (href) next.href = href
    return next
}

const readInline = (node, style, out) => {
    if (node.nodeType === Node.TEXT_NODE) return out.push({ text: node.data.replace(/[\s\u200B]+/g, ' '), ...style })
    if (node.nodeType !== Node.ELEMENT_NODE || SKIP.includes(node.tagName)) return
    if (node.tagName === 'BR') return out.push({ text: '\n', ...style })
    const next = styleOf(node, style)
    for (const child of node.childNodes) readInline(child, next, out)
}

const hasBlocks = (node) => node.nodeType === Node.ELEMENT_NODE && node.querySelector(BLOCKS) !== null

/** Chữ của một ô, một mục hay một trích dẫn có thể chứa nhiều đoạn: mỗi đoạn một dòng. */
const flatten = (node, skip = []) => {
    const lines = []
    let run = []
    const flush = () => { const spans = tidy(run); if (spans.length) lines.push(spans); run = [] }
    const visit = (parent) => {
        for (const child of parent.childNodes) {
            if (skip.includes(child.tagName)) continue
            if (hasBlocks(child) || child.matches?.(BLOCKS)) { flush(); visit(child); flush() } else readInline(child, {}, run)
        }
    }
    visit(node)
    flush()
    return tidy(lines.flatMap((spans, i) => (i ? [{ text: '\n' }, ...spans] : spans)))
}

const readItems = (list) => [...list.children].flatMap((child) => {
    if (['UL', 'OL'].includes(child.tagName)) return readItems(child)
    const own = flatten(child, ['UL', 'OL'])
    return [...(own.length ? [own] : []), ...[...child.children].filter(({ tagName }) => ['UL', 'OL'].includes(tagName)).flatMap(readItems)]
})

const readFigure = (node) => ({
    type: 'image',
    image: { _id: node.dataset.image, url: node.dataset.url, width: Number(node.dataset.width), height: Number(node.dataset.height) },
    caption: node.querySelector('figcaption')?.textContent.replace(/\s+/g, ' ').trim() ?? '',
})

export const fromDom = (root) => {
    const blocks = []
    let run = []
    const add = (type, spans) => { if (spans.length) blocks.push({ type, spans }) }
    const flush = () => { add('p', tidy(run)); run = [] }
    const visit = (parent) => {
        for (const node of parent.childNodes) {
            const { tagName } = node
            if (tagName === 'FIGURE' && node.dataset.image) { flush(); blocks.push(readFigure(node)) }
            else if (HEADINGS[tagName]) {
                flush()
                // Tiêu đề vốn đã đậm
                add(HEADINGS[tagName], tidy(flatten(node).map(({ bold, ...span }) => span)))
            } else if (tagName === 'BLOCKQUOTE') { flush(); add('quote', flatten(node)) }
            else if (tagName === 'UL' || tagName === 'OL') {
                flush()
                const items = readItems(node)
                if (items.length) blocks.push({ type: tagName.toLowerCase(), items })
            } else if (hasBlocks(node)) { flush(); visit(node); flush() }
            else if (node.nodeType === Node.ELEMENT_NODE && node.matches(BLOCKS)) { flush(); readInline(node, {}, run); flush() }
            else readInline(node, {}, run)
        }
    }
    visit(root)
    flush()
    return blocks
}

const element = (tag, ...children) => {
    const node = document.createElement(tag)
    node.append(...children)
    return node
}

const spanNodes = (spans) => spans.flatMap(({ text, bold, italic, href }) => {
    const nodes = text.split('\n').flatMap((part, i) => [...(i ? [element('br')] : []), ...(part ? [document.createTextNode(part)] : [])])
    const wrap = (tag, list) => [element(tag, ...list)]
    let list = nodes
    if (italic) list = wrap('i', list)
    if (bold) list = wrap('b', list)
    if (href) {
        list = wrap('a', list)
        list[0].setAttribute('href', href)
    }
    return list
})

export const figureNode = ({ image, caption = '' }) => {
    const figure = element('figure')
    figure.contentEditable = 'false'
    Object.assign(figure.dataset, { image: image._id, url: image.url, width: image.width, height: image.height })
    const img = element('img')
    img.src = sized(image.url, 1440)
    img.alt = ''
    const label = element('figcaption', caption)
    label.contentEditable = 'true'
    label.dataset.placeholder = 'Chú thích ảnh (không bắt buộc)'
    const remove = element('button', 'Xóa ảnh')
    remove.type = 'button'
    figure.append(img, label, remove)
    return figure
}

/** Mọi nút đều tạo bằng createElement, không ghép chuỗi HTML từ dữ liệu. */
export const toDom = (blocks) => {
    const fragment = document.createDocumentFragment()
    for (const block of blocks) {
        if (block.type === 'image') fragment.append(figureNode(block))
        else if (block.items) fragment.append(element(block.type, ...block.items.map((item) => element('li', ...spanNodes(item)))))
        else fragment.append(element(TAGS[block.type], ...spanNodes(block.spans)))
    }
    return fragment
}

/** Dữ liệu dán vào, đã bỏ hết những gì bài viết không hỗ trợ. Bài từ nguồn khác không mang theo ảnh. */
export const fromClipboard = (data) => {
    const html = data.getData('text/html')
    if (html) return fromDom(new DOMParser().parseFromString(html, 'text/html').body).filter(({ type }) => type !== 'image')
    return data.getData('text/plain').split(/\r?\n\s*\r?\n/).map((part) => ({ type: 'p', spans: tidy([{ text: part.replace(/\r\n?/g, '\n') }]) })).filter(({ spans }) => spans.length)
}

/** Server chỉ nhận mã ảnh. */
export const toPayload = (blocks) => blocks.map((block) => (block.type === 'image' ? { ...block, image: block.image._id } : block))
