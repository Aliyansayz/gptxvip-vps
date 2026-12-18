import React from 'react';
import { openConsentManager } from '../legal/ConsentService';

export interface FooterProps {
    onNavigateFinhub?: () => void;
    onNavigateAgentWorkspace?: () => void;
    onNavigateUseCases?: () => void;
    onNavigateGuide?: () => void;
    onNavigateDevLush?: () => void;
    onNavigateBlogs?: () => void;
    onNavigateCodeConcepts?: () => void;
    onNavigateProjectSurfaces?: () => void;
    onNavigateAnalyticsSurfaces?: () => void;
    theme?: 'light' | 'dark';
    accent?: 'cyan' | 'warm' | 'soc';
    caption?: string;
    wordmark?: string;
}

export const Footer: React.FC<FooterProps> = ({
    onNavigateFinhub = () => window.location.assign('/finhub'),
    onNavigateAgentWorkspace = () => window.location.assign('/workspace'),
    onNavigateUseCases = () => window.location.assign('/resources/usecases'),
    onNavigateGuide = () => window.location.assign('/guide'),
    onNavigateDevLush = () => window.location.assign('/agents'),
    onNavigateBlogs = () => window.location.assign('/blogs'),
    onNavigateCodeConcepts = () => window.location.assign('/code_concepts/general'),
    onNavigateProjectSurfaces = () => window.location.assign('/agents/templates'),
    accent = 'warm',
    caption,
    wordmark = 'GPTX.VIP™',
}) => {
    const accentHex = accent === 'soc' || accent === 'cyan' ? '#5EEAD4' : '#d8ff38';
    const accentHoverHex = accent === 'soc' || accent === 'cyan' ? '#38BDF8' : '#d8ff38';
    const scrollToTop = (e: React.MouseEvent) => {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    return (
        <footer
            id="footer"
            className="blvd-footer"
            style={{
                background: accent === 'soc' ? '#0B131E' : '#111114',
                color: '#fff',
                padding: '36px 1.25rem 20px',
                position: 'relative',
                overflow: 'hidden',
                fontFamily: "'DM Sans', Arial, sans-serif",
            }}
        >
            <style>{`
                .blvd-footer .blvd-footer-top {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 20px;
                    margin-bottom: 24px;
                    max-width: 1152px;
                    margin-left: auto;
                    margin-right: auto;
                }
                .blvd-footer .blvd-footer-kicker {
                    font-size: 10px;
                    text-transform: uppercase;
                    letter-spacing: .12em;
                    color: #a1a1aa;
                }
                .blvd-footer .blvd-footer-pill {
                    display: inline-flex;
                    align-items: center;
                    min-height: 44px;
                    border: 1px solid #77777e;
                    border-radius: 30px;
                    padding: 10px 18px;
                    font-size: 12px;
                    color: #fff;
                    text-decoration: none;
                    white-space: nowrap;
                    transition: border-color 0.2s, color 0.2s;
                }
                .blvd-footer .blvd-footer-pill:hover {
                    border-color: ${accentHex};
                    color: ${accentHex};
                }
                .blvd-footer .blvd-email {
                    display: block;
                    font-family: 'Space Grotesk', sans-serif;
                    font-size: clamp(28px, 7.2vw, 80px);
                    letter-spacing: -.075em;
                    line-height: 1.05;
                    color: ${accentHex};
                    text-decoration: none;
                    white-space: nowrap;
                    margin: 12px auto 22px;
                    max-width: 1152px;
                    transition: color 0.2s;
                }
                .blvd-footer .blvd-email:hover {
                    color: ${accentHoverHex};
                }
                .blvd-footer .blvd-footer-rule {
                    height: 1px;
                    background: #ffffff20;
                    margin: 0 auto 20px;
                    max-width: 1152px;
                }
                .blvd-footer .blvd-footer-bottom {
                    display: grid;
                    grid-template-columns: 1.4fr 1fr;
                    gap: 36px;
                    max-width: 1152px;
                    margin: 0 auto;
                }
                .blvd-footer .blvd-footer-blurb {
                    font-size: 12px;
                    line-height: 1.6;
                    color: #b5b5bc;
                    max-width: 360px;
                    margin: 0 0 12px;
                }
                .blvd-footer .blvd-footer-links {
                    display: grid;
                    grid-template-columns: repeat(3, 1fr);
                    gap: 20px;
                }
                .blvd-footer .blvd-footer-links h4 {
                    font-size: 10px;
                    text-transform: uppercase;
                    letter-spacing: .12em;
                    color: #777780;
                    margin: 0 0 12px;
                    font-weight: 700;
                }
                .blvd-footer .blvd-footer-links a,
                .blvd-footer .blvd-footer-links button {
                    display: flex;
                    align-items: center;
                    width: 100%;
                    min-height: 40px;
                    text-decoration: none;
                    color: #e9e9ec;
                    font-size: 13px;
                    margin: 0;
                    background: none;
                    border: 0;
                    padding: 6px 0;
                    font-family: inherit;
                    cursor: pointer;
                    text-align: left;
                    transition: color 0.15s;
                }
                .blvd-footer .blvd-footer-links a:hover,
                .blvd-footer .blvd-footer-links button:hover {
                    color: ${accentHex};
                }
                .blvd-footer .blvd-footer-wordmark {
                    font-family: 'Space Grotesk', sans-serif;
                    font-size: clamp(42px, 9vw, 95px);
                    line-height: .95;
                    letter-spacing: -.085em;
                    margin: 28px auto 12px;
                    max-width: 1152px;
                    color: #fff;
                }
                .blvd-footer .blvd-footer-legal {
                    display: flex;
                    justify-content: space-between;
                    gap: 15px;
                    font-size: 10px;
                    color: #777780;
                    border-top: 1px solid #ffffff20;
                    padding-top: 16px;
                    max-width: 1152px;
                    margin: 0 auto;
                }
                .blvd-footer .blvd-footer-legal a,
                .blvd-footer .blvd-footer-legal button {
                    color: inherit;
                    text-decoration: none;
                    background: none;
                    border: 0;
                    padding: 0;
                    font: inherit;
                    cursor: pointer;
                }
                .blvd-footer .blvd-footer-legal a:hover,
                .blvd-footer .blvd-footer-legal button:hover {
                    color: ${accentHex};
                }
                @media (min-width: 640px) {
                    .blvd-footer { padding: 40px 2rem 20px !important; }
                }
                @media (max-width: 650px) {
                    .blvd-footer { padding: 36px 1.25rem 20px !important; }
                    .blvd-footer .blvd-footer-top { align-items: flex-start; }
                    .blvd-footer .blvd-footer-links a,
                    .blvd-footer .blvd-footer-links button,
                    .blvd-footer .blvd-footer-legal a,
                    .blvd-footer .blvd-footer-legal button { min-height: 44px; display: inline-flex; align-items: center; }
                    .blvd-footer .blvd-email { font-size: 7.3vw; letter-spacing: -.07em; margin: 22px auto 28px; }
                    .blvd-footer .blvd-footer-bottom { grid-template-columns: 1fr; gap: 25px; }
                    .blvd-footer .blvd-footer-wordmark { margin-top: 38px; }
                    .blvd-footer .blvd-footer-legal { flex-wrap: wrap; }
                }
                @media (max-width: 380px) {
                    .blvd-footer .blvd-email { font-size: 7vw; }
                    .blvd-footer .blvd-footer-links { gap: 10px; }
                    .blvd-footer .blvd-footer-links a,
                    .blvd-footer .blvd-footer-links button { font-size: 12px; }
                }
            `}</style>

            <div className="blvd-footer-top">
                <div className="blvd-footer-kicker">Let’s make something great together</div>
                <a className="blvd-footer-pill" href="mailto:hello@gptx.vip">Start a project ↗</a>
            </div>

            <a className="blvd-email" href="mailto:hello@gptx.vip">hello@gptx.vip</a>

            <div className="blvd-footer-rule" />

            <div className="blvd-footer-bottom">
                <div>
                    <p className="blvd-footer-blurb">
                        {caption || 'We work with our strategists, designers, and engineers to deliver high-impact AI agents, interactive systems, and enterprise digital products with passion.'}
                    </p>
                    <p className="blvd-footer-blurb">© {new Date().getFullYear()} GPTX.VIP Creative Studio. All rights reserved.</p>
                </div>

                <div className="blvd-footer-links">
                    <div>
                        <h4>Navigate</h4>
                        <a href="/">Home</a>
                        <button type="button" onClick={onNavigateUseCases}>Use Cases</button>
                        <button type="button" onClick={onNavigateGuide}>Guide</button>
                        <button type="button" onClick={onNavigateAgentWorkspace}>Workspace</button>
                        <a href="/blog">Blog</a>
                        <a href="/contact">Contact</a>
                    </div>
                    <div>
                        <h4>Resources</h4>
                        <a href="mailto:hello@gptx.vip">Email ↗</a>
                        <a href="/catalog">Prompt Catalog ↗</a>
                        <a href="/resources/usecases">Case Studies ↗</a>
                        <a href="/guide">Field Guides ↗</a>
                    </div>
                    <div>
                        <h4>Explore</h4>
                        <a href="/ui-ux">Typography &amp; UI Cheatsheet ↗</a>
                        <a href="/catalog">AI Prompt Libraries ↗</a>
                        <button type="button" onClick={onNavigateUseCases}>Case Studies</button>
                        <a href="https://remove.gptx.vip" target="_blank" rel="noopener noreferrer">Remove Watermark ↗</a>
                        <button type="button" onClick={onNavigateBlogs}>Journal</button>
                    </div>
                </div>
            </div>

            <div className="blvd-footer-wordmark">{wordmark}</div>

            <div className="blvd-footer-legal">
                <span>© {new Date().getFullYear()} GPTX.VIP. Made with intention.</span>
                <span>
                    <a href="/privacy">Privacy</a> &nbsp; · &nbsp;{' '}
                    <a href="/terms">Terms</a> &nbsp; · &nbsp;{' '}
                    <a href="/security">Trust &amp; SOC 2</a> &nbsp; · &nbsp;{' '}
                    <a href="/data">GDPR Rights</a> &nbsp; · &nbsp;{' '}
                    <button type="button" onClick={() => openConsentManager()}>
                        Cookie Settings
                    </button>
                </span>
                <button type="button" onClick={scrollToTop}>Back to top ↑</button>
            </div>
        </footer>
    );
};

export default Footer;
