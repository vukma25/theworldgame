import { useState, useContext } from 'react'
import { useSelector } from "react-redux";
import { Box, Modal } from "@mui/material"
import { CameraAlt } from "@mui/icons-material"
import BadgeAvatar from "../../../../Components/BadgeAvatar/BadgeAvatar"
import FileInput from "../../../../Components/FileInput/FileInput"
import { LogContext } from '../../Profile';
import api from '../../../../lib/api';
import { errorMessage } from '../../../../features/auth/authApi';

const style = {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    width: 400,
    bgcolor: 'background.paper',
    boxShadow: 24,
};

export default function UserAvatar() {
    const { user_information: { username, avatar } } = useSelector((state) => state.profile)
    const { user } = useSelector((state) => state.auth)
    const { setLog } = useContext(LogContext)
    const [open, setOpen] = useState(false)
    const [uploading, setUploading] = useState(false)

    function handleClose() {
        setOpen(false)
    }

    function handleOpen() {
        if (avatar) setOpen(true)
    }

    async function uploadImage(e) {
        try {
            e.preventDefault()
            const form = e.target
            const formData = new FormData(form)
            setUploading(true)
            formData.append("userId", user._id)
            setLog({ type: "info", message: "Đang tải ảnh lên" })
            await api.post("user/upload/avatar", formData, { withCredentials: true })
            setLog({ type: "success", message: "Đã cập nhật ảnh đại diện" })
        } catch (e) {
            setLog({ type: "error", message: errorMessage(e) })
        } finally {
            setUploading(false)
        }

    }

    return (
        <Box sx={{ position: 'relative', display: 'inline-block' }}>
            <Box sx={{ cursor: "pointer" }} onClick={handleOpen}>
                <BadgeAvatar username={username} src={avatar} frame={user?.frame} online={false} sx={{ width: "10rem", height: "10rem", fontSize: "2.8rem" }} />
            </Box>
            <FileInput sx={{
                position: 'absolute',
                bottom: -4,
                right: -8,
                width: 36,
                height: 36,
                '& svg': { fontSize: 18 },
                bgcolor: 'primary.main',
                color: 'white',
                '&:hover': { bgcolor: 'primary.dark' },
            }} name={"avatar"} loading={uploading} uploadAction={uploadImage}
                onError={(message) => setLog({ type: "error", message })}>
                <CameraAlt />
            </FileInput>
            <Modal
                open={open}
                onClose={handleClose}
                aria-labelledby="image"
                aria-describedby="image-avatar-user"
            >
                <Box sx={style}>
                    <img src={avatar} alt='user-avatar' style={{
                        display: "block", width: "100%", height: "auto"
                    }} />
                </Box>
            </Modal>
        </Box>
    )
}