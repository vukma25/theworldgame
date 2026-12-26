import { useSelector } from "react-redux"
import { Box } from "@mui/material"
import { GuardedLink } from "../../../../Components/LinkGuard/LinkGuard"
import { SOCIAL_TYPES, cleanSocialLink } from "../../../../lib/userInput"
import { socialIcons } from "./SocialPattern"

export default function Socials() {
    const { user_information: { socialLinks } } = useSelector((state) => state.profile)

    // Kiểm tra lại cả khi hiển thị: dữ liệu cũ được lưu trước khi có bộ lọc.
    const links = SOCIAL_TYPES
        .map((type) => [type, cleanSocialLink(type, socialLinks?.[type] ?? "").value])
        .filter(([, link]) => link)

    if (links.length === 0) return null

    return (
        <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
            {links.map(([type, link]) => (
                <GuardedLink key={type} href={link} aria-label={type}>
                    {socialIcons[type]}
                </GuardedLink>
            ))}
        </Box>
    )
}
