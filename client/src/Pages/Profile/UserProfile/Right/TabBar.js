

import { Box, Tabs, Tab } from "@mui/material"
import { Person, Group } from "@mui/icons-material"

const TAB = { minHeight: 44, '& svg': { fontSize: 18 } }

export default function TabBar({ tabValue, handleTabChange }) {

    return (
        <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
            <Tabs value={tabValue} onChange={handleTabChange} sx={{ minHeight: 44, px: 1 }}>
                <Tab sx={TAB} icon={<Person />} iconPosition="start" label="Thông tin" />
                <Tab sx={TAB} icon={<Group />} iconPosition="start" label="Bạn bè" />
            </Tabs>
        </Box>
    )
}