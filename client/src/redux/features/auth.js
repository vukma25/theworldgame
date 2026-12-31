import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../lib/api';
import { authApi, errorMessage } from '../../features/auth/authApi';
import { endSession, refreshSession } from '../../features/auth/session';

/** Mở trang: đổi cookie phiên lấy access token và thông tin người dùng. */
export const bootstrapAuth = createAsyncThunk('auth/bootstrap', () => refreshSession());

export const logoutUser = createAsyncThunk('auth/logout', async (_, { rejectWithValue }) => {
    try {
        await authApi.logout();
        endSession();
    } catch (error) {
        return rejectWithValue(errorMessage(error));
    }
});

export const fetchUser = createAsyncThunk('auth/fetchUser', async (_, { rejectWithValue }) => {
    try {
        return (await api.get('/user/fetchMe')).data.user;
    } catch (error) {
        return rejectWithValue(errorMessage(error));
    }
});

const authSlice = createSlice({
    name: 'auth',
    initialState: {
        user: null,
        // loading: chưa biết đã đăng nhập hay chưa; anonymous; authenticated
        status: 'loading',
        // Số xu vừa kiếm được, để hiện lên màn hình
        gain: null,
    },
    reducers: {
        sessionChanged: (state, action) => {
            state.user = action.payload;
            if (!action.payload) state.gain = null;
            state.status = action.payload ? 'authenticated' : 'anonymous';
        },
        updateFriendRequest_auth: (state, action) => {
            state.user.friendRequests = action.payload;
        },
        updateFriendList: (state, action) => {
            state.user.friends = action.payload;
        },
        walletChanged: (state, { payload: { gained, isFull, ...wallet } }) => {
            if (!state.user) return;
            Object.assign(state.user, wallet);
            if (gained) state.gain = { gained, isFull, at: (state.gain?.at ?? 0) + 1 };
        },
        updateAvatar: (state, action) => {
            state.user.avatar = action.payload;
        },
    },
    extraReducers: (builder) => {
        builder
            // Mất mạng lúc mở trang: coi như khách, cookie vẫn còn nên tải lại là vào được.
            .addCase(bootstrapAuth.rejected, (state) => {
                if (state.status === 'loading') state.status = 'anonymous';
            })
            .addCase(fetchUser.fulfilled, (state, action) => {
                if (state.status === 'authenticated') state.user = action.payload;
            });
    },
});

export const { sessionChanged, updateFriendRequest_auth, updateFriendList, updateAvatar, walletChanged } = authSlice.actions;
export default authSlice.reducer;
