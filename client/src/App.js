
import { Provider } from 'react-redux'
import { ThemeProvider } from '@mui/material/styles'
import { store } from './redux/app/store'
import AppContent from './AppContent';
import { theme } from './theme'

function App() {

  return (
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <AppContent />
      </ThemeProvider>
    </Provider>
  );
}

export default App;
