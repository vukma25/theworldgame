import { useState, useRef, useEffect } from 'react';
import { liteClient as algoliasearch } from 'algoliasearch/lite';
import {
    InstantSearch,
    Index,
    useSearchBox,
    useInstantSearch,
} from 'react-instantsearch';
import { useNavigate } from 'react-router-dom';
import BadgeAvatar from '../BadgeAvatar/BadgeAvatar';

const searchClient = algoliasearch(process.env.REACT_APP_APPLICATION_ID, process.env.REACT_APP_SEARCH_API_KEY);

function HighlightedText({ hit, attribute }) {
    const highlightedValue = hit._highlightResult?.[attribute]?.value;
    const value = highlightedValue || hit[attribute] || '';
    const parts = String(value).split(/(<\/?(?:em|mark|ais-highlight-[^>]+)>)/gi);
    let highlightKey = 0;

    return parts.map((part, index) => {
        if (/^<(?:em|mark|ais-highlight-[^>]+)>$/i.test(part)) {
            return <mark key={`highlight-${highlightKey++}`}>{parts[index + 1] || ''}</mark>;
        }

        if (/^<\/(?:em|mark|ais-highlight-[^>]+)>$/i.test(part)) {
            return null;
        }

        if (index > 0 && /^<(?:em|mark|ais-highlight-[^>]+)>$/i.test(parts[index - 1])) {
            return null;
        }

        return <span key={`text-${index}`}>{part}</span>;
    });
}


function CustomSearchBox({ onFocus, onSubmit }) {
    const { query, refine } = useSearchBox();

    const handleChangeSearch = (e) => {
        // if (e.target.value.trim().length < 3) return
        refine(e.target.value)
    }

    return (
        <div className="search-box">
            <svg
                className="search-box__icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
            >
                <circle cx="11" cy="11" r="7" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
                className="search-box__input"
                type="text"
                placeholder="Tìm kiếm người chơi, trog chơi..."
                value={query}
                onChange={handleChangeSearch}
                onFocus={onFocus}
                onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        onSubmit(query);
                    }
                }}
            />
        </div>
    );
}

function UserHit({ hit, onSelect }) {
    return (
        <div
            className="result-item"
            role="button"
            tabIndex={0}
            onClick={() => onSelect(hit)}
            onKeyDown={(e) => e.key === 'Enter' && onSelect(hit)}
        >
            <BadgeAvatar username={hit.username} src={hit.avatar} online={false} id={hit.userId} />
            <div className="result-item__text">
                <div className="result-item__title">
                    <HighlightedText attribute="username" hit={hit} />
                </div>
                {hit.bio && <div className="result-item__subtitle">{hit.bio}</div>}
            </div>
        </div>
    );
}

function GameHit({ hit, onSelect }) {
    return (
        <div
            className="result-item"
            role="button"
            tabIndex={0}
            onClick={() => onSelect(hit)}
            onKeyDown={(e) => e.key === 'Enter' && onSelect(hit)}
        >
            <img className="result-item__avatar" src={hit.source} alt="" />
            <div className="result-item__text">
                {hit.category && (
                    <div className="result-item__subtitle">{hit.category}</div>
                )}
                <div className="result-item__title">
                    <HighlightedText attribute="name" hit={hit} />
                </div>
            </div>
        </div>
    );
}

function SectionHits({ label, hitComponent: HitComponent, onSelect }) {
    const { results } = useInstantSearch();
    const hits = results?.hits || [];

    if (hits.length === 0) return null;

    return (
        <div className="results-section">
            <div className="results-section__label">{label}</div>
            {hits.map((hit) => (
                <HitComponent key={hit.objectID} hit={hit} onSelect={onSelect} />
            ))}
        </div>
    );
}

function NoResults({ refine }) {
    return (
        <div className="search-no-results">
            <p className="search-no-results-title">Không tìm thấy kết quả</p>
            <button className="search-no-results-btn" onClick={() => refine("")}>Xóa tìm kiếm</button>
        </div>
    );
}

function SearchContent({ containerRef, isOpen, setIsOpen }) {
    const navigate = useNavigate();
    const { query, refine } = useSearchBox();
    const { scopedResults, status } = useInstantSearch();
    const userResults = scopedResults.find(({ indexId }) => indexId === 'theworldgame-users');
    const gameResults = scopedResults.find(({ indexId }) => indexId === 'theworldgame-games');
    const hasResults = scopedResults.some(({ results }) => (results?.nbHits || 0) > 0);
    const showNoResults = query.trim() && status === 'idle' && !hasResults;

    function handleUserSelect(hit) {
        const userId = hit.userId || hit.objectID;
        if (!userId) return;

        navigate(`/profile/${userId}`);
        setIsOpen(false);
    }

    function handleGameSelect(hit) {
        if (!hit.name) return;

        navigate(`/search/?q=${encodeURIComponent(hit.name)}`);
        setIsOpen(false);
    }

    function handleSubmit(query) {
        const firstUser = userResults?.results?.hits?.[0];
        const firstGame = gameResults?.results?.hits?.[0];

        if (!query.trim()) return

        if (firstUser) {
            handleUserSelect(firstUser);
        } else if (firstGame) {
            handleGameSelect(firstGame);
        }
    }

    function handleDialogKeyDown(e) {
        if (e.key === 'Escape') {
            setIsOpen(false);
        }
    }

    return (
        <div className="search-container" ref={containerRef}>
            <button
                className="mobile-search-trigger"
                type="button"
                aria-label="Mở tìm kiếm"
                onClick={() => setIsOpen(true)}
            >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <circle cx="11" cy="11" r="7" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
            </button>

            <div className="desktop-search-box">
                <CustomSearchBox onFocus={() => setIsOpen(true)} onSubmit={() => handleSubmit(query)} />
            </div>

            {isOpen && (
                <>
                    <div className="results-dropdown desktop-results-dropdown">
                        {showNoResults ? <NoResults refine={refine} /> : (
                            <>
                                <SectionHits label="Người dùng" hitComponent={UserHit} onSelect={handleUserSelect} />

                                <Index indexName="theworldgame-games">
                                    <SectionHits label="Trò chơi" hitComponent={GameHit} onSelect={handleGameSelect} />
                                </Index>
                            </>
                        )}
                    </div>

                    <div className="mobile-search-dialog" role="dialog" aria-modal="true" aria-label="Tìm kiếm" onKeyDown={handleDialogKeyDown}>
                        <button
                            className="mobile-search-dialog__backdrop"
                            type="button"
                            aria-label="Đóng tìm kiếm"
                            onClick={() => setIsOpen(false)}
                        />
                        <div className="mobile-search-dialog__panel">
                            <div className="mobile-search-dialog__header">
                                <span>Tìm kiếm</span>
                                <button type="button" aria-label="Đóng tìm kiếm" onClick={() => setIsOpen(false)}>
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                                        <line x1="6" y1="6" x2="18" y2="18" />
                                        <line x1="18" y1="6" x2="6" y2="18" />
                                    </svg>
                                </button>
                            </div>
                            <CustomSearchBox onFocus={() => setIsOpen(true)} onSubmit={() => handleSubmit(query)} />
                            <div className="mobile-search-dialog__results">
                                {showNoResults ? <NoResults refine={refine} /> : (
                                    <>
                                        <SectionHits label="Người dùng" hitComponent={UserHit} onSelect={handleUserSelect} />
                                        <Index indexName="theworldgame-games">
                                            <SectionHits label="Trò chơi" hitComponent={GameHit} onSelect={handleGameSelect} />
                                        </Index>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}

const initialUiState = {
    "theworldgame-users": { page: 1, hitsPerPage: 3 },
    "theworldgame-games": { page: 1, hitsPerPage: 3 },
};

export function Search() {
    const [isOpen, setIsOpen] = useState(false);
    const containerRef = useRef(null);

    useEffect(() => {
        function handleClickOutside(e) {
            if (containerRef.current && !containerRef.current.contains(e.target)) {
                setIsOpen(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <InstantSearch
            searchClient={searchClient}
            initialUiState={initialUiState}
            indexName="theworldgame-users"
        >

            <SearchContent containerRef={containerRef} isOpen={isOpen} setIsOpen={setIsOpen} />
        </InstantSearch>
    );
}