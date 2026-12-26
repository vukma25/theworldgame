import { useSelector } from "react-redux"
import { Box, Typography, Chip } from "@mui/material"
import { ROLES } from "../../../Admin/labels"

export default function Name() {
    const { user_information: {
        username, role
    } } = useSelector((state) => state.profile)

    return (
        <Box sx={{
            display: "flex",
            gap: "1rem", alignItems:
                "center",
            justifyContent: "center",
            mb: 1.5
        }}>
            <Typography variant="h6" component="h1" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
                {username}
            </Typography>

            <Chip
                label={ROLES[role] ?? role}
                color="primary"
                variant="outlined"
                size="small"
            />
        </Box>
    )
}