import { createTheme } from '@mui/material/styles'

const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#a63d67',
      light: '#d76a8c',
      dark: '#8f3158',
      contrastText: '#fff7fb'
    },
    background: {
      default: '#f7f4f2',
      paper: '#fffcfa'
    },
    text: {
      primary: '#302735',
      secondary: '#746b78'
    },
    divider: '#e7dfe4',
    success: { main: '#416b56' },
    warning: { main: '#93601e' },
    error: { main: '#a33e32' },
    info: { main: '#49677c' }
  },
  typography: {
    fontFamily: '"Segoe UI Variable", "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif',
    button: {
      textTransform: 'none',
      fontWeight: 650
    }
  },
  shape: {
    borderRadius: 12
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: '#f7f4f2',
          color: '#302735'
        }
      }
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          backgroundImage: 'none',
          border: '1px solid rgba(45, 31, 49, 0.13)',
          boxShadow: '0 18px 50px rgba(57, 35, 61, 0.14)'
        }
      }
    },
    MuiMenu: {
      styleOverrides: {
        paper: {
          backgroundImage: 'none',
          border: '1px solid rgba(45, 31, 49, 0.13)',
          boxShadow: '0 18px 50px rgba(57, 35, 61, 0.14)'
        }
      }
    },
    MuiTooltip: {
      defaultProps: {
        arrow: true,
        enterDelay: 450
      }
    },
    MuiButtonBase: {
      defaultProps: {
        disableRipple: true
      }
    }
  }
})

export default theme
