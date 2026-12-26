import { Box, Typography } from "@mui/material"
import { ROLES } from "../../../../Admin/labels"

export const LABELS = { username: "Tên", role: "Vai trò", email: "Email", bio: "Giới thiệu" }

export default function ViewMode({ info }) {
    return (
        <Box component="dl" sx={{ "& > div + div": { borderTop: 1, borderColor: "divider" } }}>
            {Object.entries(LABELS).map(([field, label]) => (
                <Box key={field} sx={{ display: "flex", gap: 2, py: 1.5 }}>
                    <Typography component="dt" variant="body2" color="text.secondary" sx={{ flexShrink: 0, width: "9rem", lineHeight: 1.6 }}>{label}</Typography>
                    <Typography component="dd" sx={{ minWidth: 0, overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>{(field === "role" ? ROLES[info.role] : info[field]) || "—"}</Typography>
                </Box>
            ))}
        </Box>
    )
}
