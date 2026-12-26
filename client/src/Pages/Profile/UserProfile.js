import { useSelector } from 'react-redux';
import { Grid } from '@mui/material';
import LeftPart from './UserProfile/Left'
import RightPart from './UserProfile/Right'

const UserProfile = () => {
    const { is_me } = useSelector((state) => state.profile)

    return (
        <main className="app-page">
            <Grid container spacing={2} sx={{ justifyContent: 'center' }}>
                <Grid size={{ xs: 12, md: 4 }}>
                    <LeftPart />
                </Grid>

                {is_me && <Grid size={{ xs: 12, md: 8 }}>
                    <RightPart />
                </Grid>}
            </Grid>
        </main>
    );
};

export default UserProfile;
