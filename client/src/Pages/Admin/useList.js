import { useCallback, useEffect, useRef, useState } from 'react'
import { errorMessage } from '../../features/auth/authApi'
import { useAdmin } from './AdminGate'

/** Danh sách tải dần. `field` là tên mảng trong phản hồi; đổi `query` thì tải lại từ đầu. */
export function useList(request, field, query) {
    const { call } = useAdmin()
    const [state, setState] = useState({ rows: null, hasMore: false, total: 0, busy: false, error: '' })
    const latest = useRef(0)
    const key = JSON.stringify(query)

    const load = useCallback(async (rows) => {
        // Trả lời của bộ lọc cũ về trễ thì bỏ
        const id = ++latest.current
        setState((current) => ({ ...current, busy: true, error: '' }))
        try {
            const data = await call(() => request({ ...JSON.parse(key), before: rows.at(-1)?._id }))
            if (id === latest.current) setState({ rows: [...rows, ...data[field]], hasMore: data.hasMore, total: data.total, busy: false, error: '' })
        } catch (error) {
            if (id === latest.current) setState((current) => ({ ...current, busy: false, error: errorMessage(error) }))
        }
    }, [call, request, field, key])

    useEffect(() => { load([]) }, [load])
    return { ...state, reload: () => load([]), loadMore: () => load(state.rows ?? []) }
}
