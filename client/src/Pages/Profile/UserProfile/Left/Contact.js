import { useSelector } from "react-redux"
import { Box, Typography } from "@mui/material"
import { Mail, Today } from "@mui/icons-material"
import moment from "moment/moment"

export default function Contact() {
    const { user_information: {
        email, createdAt
    } } = useSelector((state) => state.profile)

    return (
        <Box sx={{ textAlign: 'left', pt: 2, borderTop: 1, borderColor: 'divider' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <Mail fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} />
                <Typography variant="body2">{email ? `${email.slice(0, 2)}****${email.slice(-2)}` : "Chưa có email"}</Typography>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <Today fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} />
                <Typography variant="body2">
                    Tham gia ngày {moment(createdAt).format("DD/MM/YYYY")}
                </Typography>
            </Box>
        </Box>
    )
}