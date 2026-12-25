import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import ClickSpark from './components/ClickSpark';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ClickSpark
      sparkColor={['#009270', '#007358', '#ffcc00']}
      sparkCount={8}
      sparkSize={12}
      sparkRadius={26}
      duration={420}
      shape="line"
    >
      <App />
    </ClickSpark>
  </StrictMode>,
);
