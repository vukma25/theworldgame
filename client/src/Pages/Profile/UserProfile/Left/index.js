import { useSelector } from "react-redux"
import { Card, CardContent, Typography, Box } from "@mui/material"
import { useOnline } from "../../../../hook/useOnline"
import BadgeAvatar from "../../../../Components/BadgeAvatar/BadgeAvatar"
import UserAvatar from "./UserAvatar"
import InteractActionBtns from "./InteractAction"
import Name from "./Name"
import Contact from "./Contact"
import Socials from "./Socials"

export default function LeftPart() {
    const { is_me, user_information: { _id, bio, username, avatar, frame } } = useSelector((state) => state.profile)
    const isOnline = useOnline()

    return (
        <Card elevation={0} className="app-card" sx={{ position: { md: 'sticky' }, top: 'calc(var(--bar-h) + 1.6rem)' }}>
            <CardContent sx={{ textAlign: 'center', p: 3 }}>
                <Box sx={{ mb: 2 }}>
                    {is_me ? <UserAvatar /> :
                        <BadgeAvatar username={username} src={avatar} frame={frame} online={isOnline(_id)} sx={{ width: "10rem", height: "10rem", fontSize: "2.8rem" }} />}
                    {!is_me && <InteractActionBtns />}
                </Box>

                <Name />
                <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{
                        mb: 2,
                        fontStyle: 'italic',
                        lineHeight: 1.6
                    }}
                >
                    {bio}
                </Typography>

                <Contact />
                <Socials />
            </CardContent>
        </Card>
    )
}