import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
    Alert, Box, IconButton, Button, MenuItem, ButtonGroup,
    Dialog, DialogTitle, DialogActions, DialogContent
} from "@mui/material"
import {
    PersonAdd, Check, Block, Close,
    PersonRemove, HourglassEmpty, Chat, Report
} from "@mui/icons-material"
import BlockDialog from "../../../../Components/BlockDialog/BlockDialog"
import ReportDialog from "../../../../Components/ReportDialog/ReportDialog"
import { sendSignalClose } from "../../../../redux/features/menu"
import CustomizedMenus from "../../../../Components/StyledMenu/StyleMenu";
import {
    sendRequestFriend, withdrawFriendRequest,
    handleFriendRequest, setBlocked, unfriend
} from "../../../../redux/features/user"

export default function InteractActionBtns() {
    const { user: {
        _id: id, friends, friendRequests, blackList = []
    } } = useSelector((state) => state.auth)
    const { user_information: { _id, username, friendRequests: fr } } = useSelector((state) => state.profile)
    const { isLoading } = useSelector((state) => state.user)
    const [error, setError] = useState(null)
    const dispatch = useDispatch()
    const navigate = useNavigate()

    function run(request) {
        setError(null)
        dispatch(request).unwrap().catch(setError)
    }

    const [revoke, setRevoke] = useState(false)
    const [unf, setUnf] = useState(false)
    const [blocking, setBlocking] = useState(false)
    const [reporting, setReporting] = useState(false)

    function handleCloseRevokeDialog() {
        setRevoke(false)
    }

    function handleOpenRevokeDialog() {
        setRevoke(true)
    }

    function handleCloseUnfDialog() {
        setUnf(false)
    }

    function handleOpenUnfDialog() {
        setUnf(true)
    }
    function handleWithdrawRequest() {
        run(withdrawFriendRequest({ me: id, another: _id }))
        handleCloseRevokeDialog()
    }

    function handleUnfriend() {
        run(unfriend({ me: id, another: _id }))
        handleCloseUnfDialog()
    }

    function getAction() {
        if (blackList.includes(_id)) return "blocked"
        else if (friends.some((id) => id.toString() === _id.toString())) return "friend"
        else if (friendRequests.some(({ from }) => from.toString() === _id.toString())) return "pending"
        else if (fr.some(({ from }) => from.toString() === id.toString())) return "requested"
        else return "none"
    }

    function renderFriendButton(action) {
        const buttonProps = {
            variant: 'contained',
            startIcon: <PersonAdd />,
            // Chặn bấm liên tiếp khi yêu cầu trước chưa xong
            disabled: isLoading,
            sx: { borderRadius: 2, minWidth: "10rem" }
        };

        switch (action) {
            case 'blocked':
                return (
                    <Button
                        {...buttonProps} color="inherit" startIcon={<Block />}
                        onClick={() => run(setBlocked({ userId: _id, blocked: false }))}
                    >
                        Bỏ chặn
                    </Button>
                );
            case 'pending':
                return (
                    <ButtonGroup>
                        <Button
                            {...buttonProps} color="warning" startIcon={<Check />}
                            onClick={() => run(handleFriendRequest({
                                userId: id,
                                id: _id,
                                response: "accept"
                            }))}
                        >
                            Chấp nhận
                        </Button>
                        <Button
                            {...buttonProps} color="inherit" startIcon={<Close />}
                            onClick={() => run(handleFriendRequest({
                                userId: id,
                                id: _id,
                                response: "reject"
                            }))}
                        >
                            Từ chối
                        </Button>
                    </ButtonGroup>
                );
            case 'friend':
                return (
                    <Button
                        {...buttonProps} color="error" startIcon={<PersonRemove />}
                        onClick={handleOpenUnfDialog}
                    >
                        Hủy kết bạn
                    </Button>
                );
            case 'requested':
                return (
                    <Button
                        {...buttonProps} color="inherit" startIcon={<HourglassEmpty />}
                        onClick={handleOpenRevokeDialog}
                    >
                        Đã gửi lời mời
                    </Button>
                );
            default:
                return (
                    <Button
                        {...buttonProps} color="primary"
                        onClick={() => run(sendRequestFriend({
                            id,
                            userId: _id
                        }))}
                    >
                        Kết bạn
                    </Button>
                );
        }
    }


    const action = getAction()
    const isFriend = action === "friend"

    return (
        <Box sx={{ mt: 2, display: 'flex', flexWrap: "wrap", justifyContent: 'center', gap: 1 }}>
            {renderFriendButton(action)}

            <IconButton
                onClick={() => navigate(`/chat?user=${_id}`)}
                color="primary"
                aria-label="Nhắn tin"
                title={isFriend ? "Nhắn tin" : "Kết bạn để nhắn tin"}
                disabled={!isFriend}
                sx={{ border: '1px solid', borderColor: 'primary.main' }}
            >
                <Chat />
            </IconButton>

            <CustomizedMenus hasShadow={true}>
                {action !== "blocked" && <MenuItem onClick={() => { dispatch(sendSignalClose()); setBlocking(true) }}>
                    <Block fontSize="small" sx={{ mr: 1 }} />
                    Chặn
                </MenuItem>}
                <MenuItem onClick={() => { dispatch(sendSignalClose()); setReporting(true) }}>
                    <Report fontSize="small" sx={{ mr: 1 }} />
                    Báo cáo
                </MenuItem>
            </CustomizedMenus>

            {error && <Alert severity="error" sx={{ width: "100%" }}>{error}</Alert>}

            {action === "blocked" && <Alert severity="info" sx={{ width: "100%" }}>Bạn đang chặn người này.</Alert>}

            {blocking && <BlockDialog person={{ _id, username }} onClose={() => setBlocking(false)} />}

            {reporting && <ReportDialog subject={{ kind: 'user', userId: _id }} title={`Báo cáo ${username}`} onClose={() => setReporting(false)} />}

            {/* Thu hoi yeu cau ket ban */}
            <Dialog open={revoke} onClose={handleCloseRevokeDialog}>
                <DialogTitle>Xác nhận</DialogTitle>
                <DialogContent>Thu hồi lời mời kết bạn đã gửi?</DialogContent>
                <DialogActions>
                    <Button variant="outlined" onClick={handleCloseRevokeDialog}>Đóng</Button>
                    <Button variant="contained" onClick={handleWithdrawRequest}>Thu hồi</Button>
                </DialogActions>
            </Dialog>

            {/* Hoi truoc khi huy ket ban */}
            <Dialog open={unf} onClose={handleCloseUnfDialog}>
                <DialogTitle>Xác nhận</DialogTitle>
                <DialogContent>Hủy kết bạn với người này? Chat riêng của hai bạn cũng bị xóa.</DialogContent>
                <DialogActions>
                    <Button variant="outlined" onClick={handleCloseUnfDialog}>Đóng</Button>
                    <Button variant="contained" onClick={handleUnfriend}>Hủy kết bạn</Button>
                </DialogActions>
            </Dialog>
        </Box>
    )
}