import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import api from '../../lib/api'
import { errorMessage } from '../../features/auth/authApi'

export const sendRequestFriend = createAsyncThunk(
    'user/sendRequest',
    async ({ id, userId }, { rejectWithValue }) => {
        try {
            const response = await api.post(`/user/friendRequest/${userId}`,
                { id },
                { withCredentials: true })

            return response.data;
        } catch (err) {
            return rejectWithValue(errorMessage(err))
        }
    }
)

export const handleFriendRequest = createAsyncThunk(
    'user/handleRequest',
    async ({ userId, id, notificationId, response }, { rejectWithValue }) => {
        try {
            const res = await api.post('/user/friendRequest', {
                userId, id, notificationId, response
            }, { withCredentials: true })

            return res.data;
        } catch (err) {
            return rejectWithValue(errorMessage(err))
        }
    }
)

export const withdrawFriendRequest = createAsyncThunk(
    'user/withdrawRequest',
    async ({ me, another }, { rejectWithValue }) => {
        try {
            const response = await api.post("/user/friendRequest/withdraw", {
                me, another
            }, { withCredentials: true })

            return response.data
        } catch (error) {
            return rejectWithValue(errorMessage(error))
        }
    }
)

export const unfriend = createAsyncThunk(
    "user/unfriend",
    async ({ me, another }, { rejectWithValue }) => {
        try {
            const response = await api.post("/user/unfriend", {
                me, another
            }, { withCredentials: true })

            return response.data
        } catch (error) {
            return rejectWithValue(errorMessage(error));
        }
    }
)

/** Chặn hoặc bỏ chặn. Server báo `block:changed` tới mọi thiết bị, ở đó mới cập nhật danh sách bạn và lời mời. */
export const setBlocked = createAsyncThunk(
    "user/setBlocked",
    async ({ userId, blocked }, { rejectWithValue }) => {
        try {
            return (await api.post(blocked ? "/user/block" : "/user/unblock", { userId })).data
        } catch (error) {
            return rejectWithValue(errorMessage(error))
        }
    }
)

export const readNotification = createAsyncThunk(
    'notification/read',
    async ({ notificationId, id }, { rejectWithValue }) => {
        try {
            const response = await api.post('/notification/read', {
                notificationId, id
            }, { withCredentials: true })


            return response.data
        } catch (err) {
            return rejectWithValue(errorMessage(err))
        }
    }
)

export const deleteNotification = createAsyncThunk(
    'notification/delete',
    async ({ notificationId, id }, { rejectWithValue }) => {
        try {
            const response = await api.post('/notification/delete', {
                notificationId, id
            }, { withCredentials: true })


            return response.data
        } catch (err) {
            return rejectWithValue(errorMessage(err))
        }
    }
)

const initialState = {
    isLoading: false,
    response: null,
    error: null
}

const userSlice = createSlice({
    name: 'user',
    initialState,
    extraReducers: (builder) =>
        builder
            .addCase(sendRequestFriend.pending, (state) => {
                state.isLoading = true
                state.error = null
            })
            .addCase(sendRequestFriend.fulfilled, (state, action) => {
                state.isLoading = false
                state.response = action.payload
                state.error = null
            })
            .addCase(sendRequestFriend.rejected, (state, action) => {
                state.isLoading = false
                state.error = action.payload
            })
            .addCase(handleFriendRequest.pending, (state) => {
                state.isLoading = true
                state.error = null
            })
            .addCase(handleFriendRequest.fulfilled, (state, action) => {
                state.isLoading = false
                state.response = action.payload
                state.error = null
            })
            .addCase(handleFriendRequest.rejected, (state, action) => {
                state.isLoading = false
                state.error = action.payload
            })
            .addCase(withdrawFriendRequest.pending, (state) => {
                state.isLoading = true
                state.error = null
            })
            .addCase(withdrawFriendRequest.fulfilled, (state, action) => {
                state.isLoading = false
                state.response = action.payload
                state.error = null
            })
            .addCase(withdrawFriendRequest.rejected, (state, action) => {
                state.isLoading = false
                state.error = action.payload
            })
            .addCase(unfriend.pending, (state) => {
                state.isLoading = true
                state.error = null
            })
            .addCase(unfriend.fulfilled, (state, action) => {
                state.isLoading = false
                state.response = action.payload
                state.error = null
            })
            .addCase(unfriend.rejected, (state, action) => {
                state.isLoading = false
                state.error = action.payload
            })
            .addCase(readNotification.pending, (state) => {
                state.isLoading = true
                state.error = null
            })
            .addCase(readNotification.fulfilled, (state, action) => {
                state.isLoading = false
                state.response = action.payload
                state.error = null
            })
            .addCase(readNotification.rejected, (state, action) => {
                state.isLoading = false
                state.error = action.payload
            })
            .addCase(deleteNotification.pending, (state) => {
                state.isLoading = true
                state.error = null
            })
            .addCase(deleteNotification.fulfilled, (state, action) => {
                state.isLoading = false
                state.response = action.payload
                state.error = null
            })
            .addCase(deleteNotification.rejected, (state, action) => {
                state.isLoading = false
                state.error = action.payload
            })
})

export default userSlice.reducer