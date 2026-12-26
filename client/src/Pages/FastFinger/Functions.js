export const getProgress = (targetParagraph, currentIndex) => {
    if (targetParagraph.length === 0) return 0
    return (currentIndex / targetParagraph.length) * 100
}
