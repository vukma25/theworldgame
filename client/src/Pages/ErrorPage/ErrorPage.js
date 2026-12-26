
import { Link, useNavigate } from 'react-router-dom';
import { Warning } from '@mui/icons-material'
import '../../assets/styles/ErrorPage.css'

function ErrorPage() {
    const navigate = useNavigate();

    const handleReload = () => {
        window.location.reload();
    };

    const handleGoBack = () => {
        navigate(-1);
    };

    return (
        <div className="error-container">
            <div className="error-content">
                <div className="error-icon">
                    <Warning sx={{fontSize:"5rem",color:"var(--danger)"}}/>
                </div>

                <h1 className="error-title">
                    Dịch vụ tạm thời gián đoạn
                </h1>

                <p className="error-message">
                    Dịch vụ đang bận hoặc đang bảo trì. Bạn vui lòng thử lại sau ít phút.
                </p>

                <div className="action-buttons">
                    <button onClick={handleReload} className="reload-button">
                        Tải lại trang
                    </button>

                    <button onClick={handleGoBack} className="back-button">
                        Quay lại
                    </button>

                    <Link to="/" className="home-button">
                        Trang chủ
                    </Link>
                </div>
            </div>
        </div>
    );
}

export default ErrorPage;