
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../lib/api'

export const loginUser = createAsyncThunk(
    'auth/login',
    async ({ email, password }, { rejectWithValue }) => {
        try {
            const response = await api.post('/auth/login', {
                email, password
            }, { withCredentials: true })

            return response.data;
        } catch (error) {
            console.log(error)
            return rejectWithValue(error.response?.data?.message || 'Login failed');
        }
    }
);

export const verifyLoginTicket = createAsyncThunk(
    'auth/verifyLoginTicket',
    async ({ ticketId, otp }, { rejectWithValue }) => {
        try {
            const response = await api.post('/auth/verify-ticket', {
                ticketId,
                otp,
            }, { withCredentials: true });

            return response.data;
        } catch (error) {
            return rejectWithValue(error.response?.data?.message || 'Unable to verify login ticket');
        }
    }
);

export const registerUser = createAsyncThunk(
    'auth/register',
    async (userData, { rejectWithValue }) => {
        try {
            const { username, password, email } = userData
            const response = await api.post('/auth/register', { username, password, email });

            if (response.statusText !== 'Created') throw new Error('Error: register failed');

            return response.data;
        } catch (error) {
            return rejectWithValue(error.response.data.message);
        }
    }
);

export const logoutUser = createAsyncThunk(
    'auth/logout',
    async (_, { rejectWithValue }) => {
        try {
            const response = await api.post("/auth/logout", { data: "test" }, { withCredentials: true })
            return true;
        } catch (error) {
            return rejectWithValue(error.response.data.message);
        }
    }
);

export const logoutForceUser = createAsyncThunk(
    'auth/logout/force',
    async (_, { rejectWithValue }) => {
        try {
            const response = await api.post("/auth/logout/force", { data: "test" })
            return true;
        } catch (error) {
            return rejectWithValue(error.response.data.message);
        }
    }
)

export const refreshToken = createAsyncThunk(
    'auth/refresh',
    async (_, { rejectWithValue }) => {
        try {
            const response = await api.post('/auth/refresh', {}, { withCredentials: true });
            console.log(response)
            if (response.status !== 200) throw new Error('Error: refresh token failed');
            console.log("Pass")
            const data = response.data;
            console.log(data)

            return data.accessToken;
        } catch (error) {
            return rejectWithValue(error.response.data.message);
        }
    }
);

export const fetchUser = createAsyncThunk(
    'auth/fetchUser',
    async (_, { rejectWithValue }) => {
        try {
            const response = await api.get('/user/fetchMe')

            if (response.statusText !== 'OK') throw new Error("In maintaining process")

            return response.data.user
        } catch (error) {
            return rejectWithValue(error);
        }
    }
)

// Auth Slice
const authSlice = createSlice({
    name: 'auth',
    initialState: {
        user: null,
        accessToken: null,
        ticketId: null,
        redirectUrl: null,
        requiresTOTP: false,
        provider: null,
        isLoading: false,
        error: null,
        register: false,
        isAuthenticated: false
    },
    reducers: {
        updateFriendRequest_auth: (state, action) => {
            state.user.friendRequests = action.payload
        },
        updateFriendList: (state, action) => {
            state.user.friends = action.payload
        },
        updateAvatar: (state, action) => {
            state.user.avatar = action.payload
        },
        clearError: (state) => {
            state.error = null;
        },
        setAuthenticated: (state, action) => {
            state.isAuthenticated = action.payload;
        }
    },
    extraReducers: (builder) => {
        builder
            // Login
            .addCase(loginUser.pending, (state) => {
                state.isLoading = true;
                state.error = null;
            })
            .addCase(loginUser.fulfilled, (state, action) => {
                state.isLoading = false;
                if (action.payload?.redirectUrl) {
                    state.redirectUrl = action.payload.redirectUrl;
                    state.ticketId = action.payload.ticketId || null;
                    state.requiresTOTP = Boolean(action.payload.requiresTOTP);
                    state.provider = action.payload.provider || null;
                    state.user = null;
                    state.accessToken = null;
                    state.isAuthenticated = false;
                } else {
                    state.user = action.payload?.user || null;
                    state.accessToken = action.payload?.accessToken || null;
                    state.isAuthenticated = Boolean(action.payload?.accessToken);
                    state.redirectUrl = null;
                    state.ticketId = null;
                    state.requiresTOTP = false;
                    state.provider = null;
                }
                state.error = null;
            })
            .addCase(loginUser.rejected, (state, action) => {
                state.isLoading = false;
                state.error = action.payload;
                state.isAuthenticated = false;
            })
            .addCase(verifyLoginTicket.pending, (state) => {
                state.isLoading = true;
                state.error = null;
            })
            .addCase(verifyLoginTicket.fulfilled, (state, action) => {
                state.isLoading = false;
                state.user = action.payload?.user || null;
                state.accessToken = action.payload?.accessToken || null;
                state.isAuthenticated = Boolean(action.payload?.accessToken);
                state.redirectUrl = null;
                state.ticketId = null;
                state.requiresTOTP = false;
                state.provider = null;
                state.error = null;
            })
            .addCase(verifyLoginTicket.rejected, (state, action) => {
                state.isLoading = false;
                state.error = action.payload;
                state.isAuthenticated = false;
            })
            // Register
            .addCase(registerUser.pending, (state) => {
                state.isLoading = true;
                state.error = null;
            })
            .addCase(registerUser.fulfilled, (state) => {
                state.isLoading = false;
                state.register = true;
                state.error = null;
            })
            .addCase(registerUser.rejected, (state, action) => {
                state.isLoading = false;
                state.error = action.payload
            })
            // Logout
            .addCase(logoutUser.fulfilled, (state) => {
                state.user = null;
                state.accessToken = null;
                state.isAuthenticated = false;
            })
            .addCase(logoutForceUser.fulfilled, (state) => {
                state.user = null;
                state.accessToken = null;
                state.isAuthenticated = false;
            })
            // Refresh Token
            .addCase(refreshToken.pending, (state) => {
                state.isLoading = true
            })
            .addCase(refreshToken.fulfilled, (state, action) => {
                state.accessToken = action.payload;
                state.isLoading = false;
                state.isAuthenticated = true;
            })
            .addCase(refreshToken.rejected, (state) => {
                state.isLoading = false;
                state.isAuthenticated = false;
            })
            .addCase(fetchUser.pending, (state) => {
                state.isLoading = true
            })
            .addCase(fetchUser.fulfilled, (state, action) => {
                state.user = action.payload;
                state.isLoading = false
            })
            .addCase(fetchUser.rejected, (state, action) => {
                state.isLoading = false
                state.error = action.payload
            });
    }
});

export const {
    clearError, setAuthenticated, updateFriendList, updateAvatar,
    updateFriendRequest_auth
} = authSlice.actions;
export default authSlice.reducer;