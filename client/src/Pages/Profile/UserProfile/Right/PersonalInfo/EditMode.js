import { useState, useContext } from "react";
import { useSelector, useDispatch } from "react-redux";
import {
    Box, Grid, Button, CircularProgress, TextField,
    Typography, Divider
} from "@mui/material"
import { Check } from "@mui/icons-material"
import { updateProfile } from "../../../../../redux/features/profile";
import { LogContext } from "../../../Profile";
import { fetchUser } from "../../../../../redux/features/auth";
import {
    BIO_MAX, LINK_MAX, SOCIAL_TYPES, USERNAME_MAX, cleanBio, cleanSocialLink, cleanUsername
} from "../../../../../lib/userInput";
import { ROLES } from "../../../../Admin/labels";
import { ProfileContext } from "../index";
import { LABELS } from "./ViewMode";

const labelOf = (field) => LABELS[field] ?? (field === "other" ? "Liên kết khác" : field.charAt(0).toUpperCase() + field.slice(1))

export default function EditMode({ info }) {
    const { user_information: { _id }, isSaving } = useSelector((state) => state.profile)
    const dispatch = useDispatch()
    const { email, role } = info
    const [initial] = useState(() => ({
        username: info.username,
        bio: info.bio,
        ...Object.fromEntries(SOCIAL_TYPES.map((type) => [type, info.socialLinks?.[type] ?? ""]))
    }))
    const [form, setForm] = useState(initial)
    const { setLog } = useContext(LogContext)
    const { setMode } = useContext(ProfileContext)

    // Tính lại ở mỗi lần gõ, nên lỗi luôn khớp với nội dung đang hiện.
    const cleaned = {
        username: cleanUsername(form.username),
        bio: cleanBio(form.bio),
        ...Object.fromEntries(SOCIAL_TYPES.map((type) => [type, cleanSocialLink(type, form[type])]))
    }

    const handleInputChange = (field) => (event) => {
        const { value } = event.target
        setForm((current) => ({ ...current, [field]: value }))
    }

    async function handleSave() {
        if (Object.values(cleaned).some(({ error }) => error)) {
            setLog({ type: "error", message: "Vui lòng sửa các ô đang báo lỗi" })
            return
        }
        if (Object.keys(form).every((field) => cleaned[field].value === initial[field])) {
            setLog({ type: "error", message: "Bạn chưa thay đổi gì" })
            return
        }
        try {
            setLog({ type: "info", message: "Đang cập nhật" })
            await dispatch(updateProfile({
                id: _id,
                username: cleaned.username.value,
                bio: cleaned.bio.value,
                socialLinks: Object.fromEntries(SOCIAL_TYPES.map((type) => [type, cleaned[type].value]))
            })).unwrap()
            dispatch(fetchUser())
            setLog({ type: "success", message: "Đã cập nhật hồ sơ" })
            setMode("view")
        } catch (message) {
            // Ở lại form để người dùng không mất nội dung vừa nhập.
            setLog({ type: "error", message: typeof message === "string" ? message : "Cập nhật không thành công" })
        }
    }

    function renderField(field, { hint = "", maxLength, ...props } = {}) {
        const { error } = cleaned[field]
        return (
            <Grid key={field} size={{ xs: 12 }}>
                <TextField
                    fullWidth
                    size="small"
                    label={labelOf(field)}
                    value={form[field]}
                    helperText={error ?? hint}
                    error={Boolean(error)}
                    onChange={handleInputChange(field)}
                    variant="outlined"
                    slotProps={{ htmlInput: { maxLength } }}
                    {...props}
                />
            </Grid>
        )
    }

    function renderReadOnly(field, value, hint = "") {
        return (
            <Grid key={field} size={{ xs: 12 }}>
                <TextField fullWidth size="small" label={labelOf(field)} value={value} variant="outlined" helperText={hint} disabled />
            </Grid>
        )
    }

    return (
        <Box>
            <Grid container spacing={2}>
                {renderField("username", { maxLength: USERNAME_MAX })}
                {renderReadOnly("email", email, "Đổi email trong Cài đặt bảo mật")}
                {renderField("bio", { multiline: true, minRows: 3, hint: `${form.bio.length}/${BIO_MAX}` })}
                {renderReadOnly("role", ROLES[role] ?? role)}
                <Divider sx={{ width: "100%" }} />
                <Typography fontWeight={600}>Mạng xã hội</Typography>
                {SOCIAL_TYPES.map((type) => renderField(type, { maxLength: LINK_MAX }))}

                <Grid size={{ xs: 12 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
                        <Button
                            variant="outlined"
                            onClick={() => setMode("view")}
                            disabled={isSaving}
                        >
                            Hủy
                        </Button>
                        <Button
                            variant="contained"
                            onClick={handleSave}
                            disabled={isSaving}
                            startIcon={isSaving ? <CircularProgress size={20} /> : <Check />}
                        >
                            Lưu
                        </Button>
                    </Box>
                </Grid>
            </Grid>
        </Box>
    )
}
