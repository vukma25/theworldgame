import { useState, useEffect, createContext } from 'react';
import { useParams } from "react-router"
import { useSelector, useDispatch } from 'react-redux';
import { Alert, Box, CircularProgress } from "@mui/material"
import UserProfile from './UserProfile';
import GoTopBtn from '../../Components/GoTopBtn/GoTopBtn'
import { getMyProfile, getAnotherProfile } from '../../redux/features/profile';
import Logger from '../../Components/Logger/Logger';

export const LogContext = createContext()

const Profile = () => {
    const { isLoading, error, user_information } = useSelector((state) => state.profile)
    const myId = useSelector((state) => state.auth.user?._id)
    const dispatch = useDispatch()
    const params = useParams()
    const [log, setLog] = useState({ type: "info", message: "" })

    useEffect(() => {
        if (params?.id && params.id !== myId) {
            dispatch(getAnotherProfile({ id: params.id }))
        } else {
            dispatch(getMyProfile())
        }
    }, [params?.id, myId, dispatch])

    if (error) {
        return <Box sx={{ maxWidth: 600, mx: "auto", pt: "var(--page-top)", px: 2 }}><Alert severity="error">{error}</Alert></Box>
    }

    if (isLoading || !user_information) {
        return <div className="app-center"><CircularProgress aria-label="Đang tải" /></div>
    }

    return (
        <LogContext.Provider value={{ log, setLog }}>
            <UserProfile />
            <GoTopBtn />
            <Logger log={log} setLog={setLog} />
        </LogContext.Provider>
    );
};

export default Profile;