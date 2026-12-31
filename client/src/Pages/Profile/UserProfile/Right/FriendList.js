import { useSelector, useDispatch } from "react-redux"
import {
    Box, Typography, Button, Grid, Card, Stack,
    Dialog, DialogActions, DialogContent, DialogTitle,
    Divider, Paper
} from "@mui/material"
import { Group } from "@mui/icons-material"
import BadgeAvatar from "../../../../Components/BadgeAvatar/BadgeAvatar"
import { useOnline } from "../../../../hook/useOnline"
import { friendModal } from "../../../../redux/features/profile"

export default function FriendList() {
    const { user_information: { friends }, friend_list_modal } = useSelector((state) => state.profile)
    const isOnline = useOnline()
    const dispatch = useDispatch()

    return (
        <Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography fontWeight={600}>
                    Bạn bè ({friends.length})
                </Typography>
                {friends.length > 6 && <Button
                    variant="outlined"
                    size="small"
                    onClick={() => { dispatch(friendModal(true)) }}
                >
                    Xem tất cả
                </Button>}
            </Box>

            <Grid container spacing={2}>
                {friends.slice(0, 6).map((friend) => {
                    const { _id, username, avatar, frame } = friend

                    return (<Grid size={{ xs: 6, md: 4 }} key={_id}>
                        <Card variant="outlined" sx={{ textAlign: 'center', p: 2 }}>
                            <BadgeAvatar
                                username={username}
                                src={avatar}
                                frame={frame}
                                online={isOnline(_id)}
                                id={_id}
                            />
                            <Typography variant="body1" fontWeight="medium" sx={{ mt: 2 }}>
                                {username}
                            </Typography>
                        </Card>
                    </Grid>)
                })}
            </Grid>

            <Dialog
                open={friend_list_modal}
                onClose={() => dispatch(friendModal(false))}
                maxWidth="sm"
                fullWidth
            >
                <DialogTitle>
                    <Box sx={{ display: 'flex', alignItems: 'center' }}>
                        <Group sx={{ mr: 1 }} />
                        Tất cả bạn bè ({friends.length})
                    </Box>
                </DialogTitle>
                <DialogContent
                    dividers
                    sx={{
                        height: "40rem",
                        overflowY: "auto"
                    }}
                >
                    <Stack
                        direction="column"
                        divider={<Divider orientation="vertical" flexItem />}
                        spacing={1} sx={{ py: 1 }}
                    >
                        {friends.map((friend) => {
                            const { _id, username, avatar, frame } = friend

                            return (
                                <Paper
                                    key={_id}
                                    sx={{
                                        width: "100%", p: 1.5, display: "flex", boxShadow: "none", border: "1px solid var(--border)",
                                        justifyContent: "start", alignItems: "center", gap: "1rem"
                                    }}>
                                    <BadgeAvatar
                                        username={username}
                                        src={avatar}
                                        frame={frame}
                                        online={isOnline(_id)}
                                        id={_id}
                                    />
                                    <Typography fontWeight={500}>
                                        {username}
                                    </Typography>
                                </Paper>)
                        })}</Stack>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => dispatch(friendModal(false))}>Đóng</Button>
                </DialogActions>
            </Dialog>
        </Box >
    )
}