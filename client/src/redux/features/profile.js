import { createSlice, createAsyncThunk } from "@reduxjs/toolkit"
import api from "../../lib/api"
import { errorMessage } from "../../features/auth/authApi"

const initialState = {
    "user_information": null,
    "is_me": true,
    "current_relationship": "none",
    "friend_list_modal": false,
    "isLoading": false,
    "isSaving": false,
    "error": null
}

export const getMyProfile = createAsyncThunk(
    "profile/me",
    async (_, { rejectWithValue }) => {
        try {
            const response = await api.get("user/fetchMe/detail", { withCredentials: true })

            if (response.status !== 200) throw new Error("Không tải được thông tin")

            return response.data
        } catch (err) {
            return rejectWithValue(errorMessage(err))
        }
    }
)

export const getAnotherProfile = createAsyncThunk(
    "profile/another",
    async ({ id }, { rejectWithValue }) => {
        try {
            const response = await api.get(`user/fetchUser/${id}`, { withCredentials: true })

            if (response.status !== 200) throw new Error("Không tải được thông tin")

            return response.data
        } catch (err) {
            return rejectWithValue(errorMessage(err))
        }
    }
)

export const updateProfile = createAsyncThunk(
    "profile/update",
    async ({ id, username, bio, socialLinks }, { rejectWithValue }) => {
        try {
            const response = await api.post("user/update/profile", {
                id, username, bio, socialLinks
            }, { withCredentials: true })

            return response.data
        } catch (err) {
            return rejectWithValue(errorMessage(err))
        }
    }
)

const profileSlice = createSlice({
    name: "profile",
    initialState,
    reducers: {
        friendModal: (state, action) => {
            state.friend_list_modal = action.payload
        },
        setAvatar: (state, action) => {
            // Đang xem hồ sơ người khác thì không được gắn avatar của mình vào.
            if (state.is_me && state.user_information) state.user_information.avatar = action.payload
        },
        updateFriendRequest: (state, action) => {
            if (state.user_information) state.user_information.friendRequests = action.payload
        }
    },
    extraReducers: (builder) =>
        builder
            .addCase(getMyProfile.pending, (state) => {
                state.isLoading = true
                state.error = null
            })
            .addCase(getMyProfile.fulfilled, (state, action) => {
                state.isLoading = false
                state.user_information = action.payload.user
                state.is_me = true
            })
            .addCase(getMyProfile.rejected, (state, action) => {
                state.isLoading = false
                state.error = action.payload
            })
            .addCase(getAnotherProfile.pending, (state) => {
                state.isLoading = true
                state.error = null
            })
            .addCase(getAnotherProfile.fulfilled, (state, action) => {
                state.isLoading = false
                state.user_information = action.payload.user
                state.is_me = false
            })
            .addCase(getAnotherProfile.rejected, (state, action) => {
                state.isLoading = false
                state.error = action.payload
            })
            .addCase(updateProfile.pending, (state) => {
                state.isSaving = true
            })
            .addCase(updateProfile.fulfilled, (state, action) => {
                state.isSaving = false
                state.user_information.username = action.payload.username
                state.user_information.email = action.payload.email
                state.user_information.bio = action.payload.bio
                state.user_information.socialLinks = action.payload.socialLinks
            })
            .addCase(updateProfile.rejected, (state) => {
                state.isSaving = false
            })
})


export const {
    friendModal, setAvatar,
    updateFriendRequest
} = profileSlice.actions
export default profileSlice.reducer