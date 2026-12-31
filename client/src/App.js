
import createCache from '@emotion/cache'
import { CacheProvider } from '@emotion/react'
import { Provider } from 'react-redux'
import { store } from './redux/app/store'
import AppContent from './AppContent';
import { FestivalProvider } from './festival/Festival'

// CSS của từng trang được tải dần vào <head>. Để style của MUI trong <body> thì nó luôn đứng sau, thứ tự ưu tiên không đổi theo trang mở trước.
const styleCache = createCache({ key: 'css', container: document.body })

function App() {

  return (
    <Provider store={store}>
      <CacheProvider value={styleCache}>
        <FestivalProvider>
          <AppContent />
        </FestivalProvider>
      </CacheProvider>
    </Provider>
  );
}

export default App;
