import { createTheme } from '@mui/material/styles'
export const createUtahaTheme = (dark = false) => createTheme({
    palette: {
        mode:dark?'dark':'light', primary:{main:dark?'#e1a0bc':'#9d2f5c'},
        background:{default:dark?'#19161e':'#f4eff4',paper:dark?'#25202d':'#fffaff'},
        text:{primary:dark?'#f7eff7':'#281f2b',secondary:dark?'#bfb1c5':'#685e6b'},
        divider:dark?'#44384b':'#e0d6e2', success:{main:dark?'#86bca0':'#416b56'},
        warning:{main:dark?'#dfbc77':'#93601e'},error:{main:dark?'#ef9c94':'#a33e32'},
    },
    typography:{fontFamily:'"Segoe UI Variable", "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif',button:{textTransform:'none',fontWeight:600}},
    shape:{borderRadius:10},
    components:{
        MuiCssBaseline:{styleOverrides:{body:{backgroundColor:'var(--utaha-bg)',color:'var(--utaha-text)'}}},
        MuiDialog:{styleOverrides:{paper:{backgroundImage:'none',border:'1px solid var(--utaha-border)'}}},
        MuiMenu:{styleOverrides:{paper:{backgroundImage:'none',border:'1px solid var(--utaha-border)'}}},
        MuiTooltip:{defaultProps:{arrow:true,enterDelay:450}},
        MuiButtonBase:{defaultProps:{disableRipple:true}},
    },
})
export default createUtahaTheme()
