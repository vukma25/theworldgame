import { Link } from 'react-router-dom'
import guides from '../../seo/guides.json'
import { findGame } from '../Navbar/Static/Links'
import '../../assets/styles/GameGuide.css'

/** Hướng dẫn nằm dưới bàn chơi. scripts/prerender.js viết sẵn cùng nội dung này vào HTML, đổi bố cục thì đổi cả hai. */
export default function GameGuide({ path }) {
    const guide = guides[path]
    if (!guide) return null
    return (
        <article className="game-guide">
            <header>
                <h2>{guide.heading}</h2>
                <p>{guide.intro}</p>
            </header>
            <div className="game-guide__sections">
                {guide.sections.map(({ title, items }) => (
                    <section key={title}>
                        <h3>{title}</h3>
                        <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>
                    </section>
                ))}
            </div>
            <section>
                <h3>Câu hỏi thường gặp</h3>
                <dl>{guide.faq.map(([question, answer]) => <div key={question}><dt>{question}</dt><dd>{answer}</dd></div>)}</dl>
            </section>
            <nav aria-label="Trò chơi liên quan">
                <h3>Trò chơi khác</h3>
                <div className="game-guide__related">
                    {guide.related.map(findGame).map(({ path: to, name, icon }) => <Link key={to} to={to}>{icon} {name}</Link>)}
                    <Link to="/games">Tất cả trò chơi</Link>
                </div>
            </nav>
        </article>
    )
}
