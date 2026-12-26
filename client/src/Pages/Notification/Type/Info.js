import { useCallback } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import {
    Accordion, AccordionActions, AccordionSummary,
    AccordionDetails, Typography, Button
} from '@mui/material';
import { ExpandMore } from '@mui/icons-material';
import { readNotification, deleteNotification } from '../../../redux/features/user';

export default function Notification({ title, content, reveal }) {
    const { user: { _id } } = useSelector((state) => state.auth)
    const { notifications } = useSelector((state) => state.event)
    const { isLoading } = useSelector((state) => state.user) 
    const dispatch = useDispatch()

    const read = useCallback((notificationId, id) => {
        const r = notifications.find(({ reveal: { id }}) => id.toString() === notificationId.toString())
        if (!r.reveal.unread) return

        if (isLoading) return

        dispatch(readNotification({ notificationId, id }))
    }, [isLoading])
    const del = useCallback((notificationId, id) => {
        if (isLoading) return

        dispatch(deleteNotification({ notificationId, id }))
    }, [isLoading])

    return (
        <Accordion disableGutters square elevation={0} sx={{ borderBottom: '1px solid var(--ink-200)', '&::before': { display: 'none' } }}>
            <AccordionSummary expandIcon={<ExpandMore />} sx={{ bgcolor: reveal.unread ? 'var(--secondary-soft)' : 'transparent' }}>
                <Typography component="span" sx={{ fontWeight: reveal.unread ? 700 : 500 }}>{title}</Typography>
            </AccordionSummary>
            <AccordionDetails>{content}</AccordionDetails>
            <AccordionActions>
                {reveal.unread && <Button onClick={() => read(reveal.id, _id)}>Đánh dấu đã đọc</Button>}
                <Button color="error" onClick={() => del(reveal.id, _id)}>Xóa</Button>
            </AccordionActions>
        </Accordion>
    )
}
