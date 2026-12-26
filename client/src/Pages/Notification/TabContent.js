import Friend from './Type/Friend'
import Info from './Type/Info'

export default function TabContent({ content, tab }) {
    if (content.length === 0) return <p style={{ padding: '3.2rem 1.6rem', textAlign: 'center', color: 'var(--ink-500)' }}>Chưa có gì ở đây</p>

    const Item = tab === 0 ? Friend : Info
    return content.map(({ title, content: text, reveal }) => <Item key={reveal.id} title={title} content={text} reveal={reveal} />)
}
