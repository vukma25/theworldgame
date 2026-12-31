/** Đồng xu. Cỡ theo cỡ chữ nơi đặt. */
export default function Coin() {
    return (
        <svg className="coin" viewBox="0 0 24 24" width="1.4em" height="1.4em" aria-hidden="true">
            <circle cx="12" cy="12" r="11" fill="#B86B00" />
            <circle cx="12" cy="11.4" r="10.4" fill="#FFC52E" />
            <circle cx="12" cy="11.4" r="7.6" fill="#F29A0C" />
            <circle cx="12" cy="12" r="7" fill="#FFD95E" />
            <path d="M12 7.2l1.45 2.95 3.25.47-2.35 2.3.55 3.23L12 14.62l-2.9 1.53.55-3.23-2.35-2.3 3.25-.47z" fill="#B86B00" />
        </svg>
    )
}

export const formatCoins = (coins = 0) => coins.toLocaleString('vi-VN')
