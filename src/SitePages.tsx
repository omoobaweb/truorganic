import { ArrowRight, Leaf, Menu, X, Users, Sprout, HeartPulse, Wheat, Landmark, Laptop, BookOpen, MapPin, Mail, Handshake, CloudSun, ClipboardCheck, Globe2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Marketplace } from "./Marketplace";

const links = [
  ["Home", "/"], ["About", "/about"], ["Our focus", "/focus"],
  ["Programmes", "/programmes"], ["Marketplace", "/marketplace"],
  ["Knowledge", "/knowledge"], ["Contact", "/contact"]
] as const;

function SiteHeader() {
  const [open, setOpen] = useState(false);
  return <><div className="topline">COMMUNITY-LED DEVELOPMENT. SHARED PROGRESS. <a href="/about">Discover our approach ↗</a></div>
    <header className="site-page-header"><a className="logo" href="/" aria-label="TruORGANIC home"><img src="/assets/truorganic-logo.svg" alt="TruORGANIC — Innovation, Productivity, Excellence"/></a>
      <button className="mobile" onClick={() => setOpen(!open)} aria-label="Toggle menu">{open ? <X/> : <Menu/>}</button>
      <nav className={open ? "show" : ""}>{links.map(([label,href]) => <a key={href} href={href} className={window.location.pathname.replace(/\\/$/, '') === href ? 'active' : ''} aria-current={window.location.pathname.replace(/\\/$/, '') === href ? 'page' : undefined} onClick={() => setOpen(false)}>{label}</a>)}<a className="navbtn" href="/contact">Partner with us ↗</a></nav>
    </header></>;
}
function SiteFooter() {
  return <footer><div className="footmain"><div><img src="/assets/truorganic-logo.svg" alt="TruORGANIC"/><p>Empowering People. Strengthening Enterprises. Transforming Communities.</p></div>
    <div><b>Explore</b>{links.slice(1,6).map(([label,href])=><a key={href} href={href}>{label}</a>)}</div>
    <div><b>Connect</b><a href="/contact">Partner with us</a><a href="/contact">Volunteer</a><a href="/admin">Marketplace admin</a></div>
    <div><b>Our location</b><span>Ilorin, Kwara State, Nigeria</span><a href="mailto:truorganicinitiative@gmail.com">truorganicinitiative@gmail.com</a><a href="https://wa.me/2347036305205" target="_blank" rel="noreferrer">WhatsApp: +234 703 630 5205</a></div>
  </div><div className="footbottom">© {new Date().getFullYear()} TruORGANIC Initiative for Social and Communities Development. <a href="/">Back home ↑</a></div></footer>;
}
const focus = [
  [Users,"Youth and Women’s Empowerment","Building leadership, entrepreneurial, technical and digital capabilities."],
  [Sprout,"Enterprise and Economic Empowerment","Helping emerging businesses formalise, access markets and grow sustainably."],
  [HeartPulse,"Public Health Advocacy and Research","Advancing health equity through evidence-led advocacy and communications."],
  [Wheat,"Sustainable Agriculture and Food Security","Supporting climate-smart agriculture and resilient local food systems."],
  [Leaf,"Climate and Environmental Sustainability","Promoting climate resilience, environmental protection and circular practices."],
  [Landmark,"Governance and Civic Engagement","Strengthening citizen participation, transparency and social accountability."],
  [Laptop,"Digital Inclusion and Innovation","Expanding digital skills and access to appropriate technologies."],
  [BookOpen,"Research, Advocacy and Partnerships","Generating knowledge and building partnerships for lasting change."]
] as const;
function PageFrame({eyebrow,title,lead,children}:{eyebrow:string;title:ReactNode;lead:string;children:ReactNode}) {
  return <><SiteHeader/><main className="inner-page"><section className="inner-hero"><small>{eyebrow}</small><h1>{title}</h1><p>{lead}</p></section>{children}</main><SiteFooter/></>;
}
function AboutPage(){return <PageFrame eyebrow="ABOUT TRUORGANIC" title={<>Empowering people.<br/><em>Transforming communities.</em></>} lead="TruORGANIC Initiative for Social and Communities Development is a social impact organisation advancing sustainable agriculture, climate resilience and inclusive community development across Nigeria.">
  <section className="inner-content two-col"><div><small>OUR STORY</small><h2>Change is strongest when it is <em>shared.</em></h2></div><div><p>We work with smallholder farmers, particularly women and young people, to strengthen livelihoods and build resilient agricultural communities through climate information services, regenerative agriculture training, digital tools, access to markets and sustainable enterprise development.</p><p>Through innovation, strategic partnerships and community-led initiatives, we connect people to knowledge, resources, opportunities and markets that support long-term economic and environmental sustainability.</p></div></section>
  <section className="inner-content info-cards"><article><small>OUR AIM</small><h3>Inclusive development</h3><p>Inclusive social and economic development shaped by empowered people and resilient communities.</p></article><article><small>OUR VISION</small><h3>A society where all can thrive</h3><p>A just, inclusive and resilient society where everyone has the opportunity and agency to thrive.</p></article><article><small>OUR MISSION</small><h3>Enable community-led progress</h3><p>Build capabilities and enable community-led progress through programmes, advocacy and collaboration.</p></article></section>
  <section className="inner-content"><small>OUR VALUES</small><h2>Principles that keep us <em>grounded.</em></h2><div className="inner-pill-list">{["Integrity","Inclusion","Empowerment","Innovation","Sustainability","Accountability","Collaboration","Community ownership"].map(x=><span key={x}>{x}</span>)}</div></section>
</PageFrame>}
function FocusPage(){return <PageFrame eyebrow="OUR THEMATIC AREAS" title={<>Eight pathways.<br/><em>One shared purpose.</em></>} lead="Our work connects people, opportunity and practical action across the issues that shape everyday lives.">
  <section className="inner-content inner-focus-grid">{focus.map(([Icon,title,desc],i)=><article key={title}><span className="focus-number">0{i+1}</span><Icon/><h3>{title}</h3><p>{desc}</p></article>)}</section>
</PageFrame>}
const initiatives=[
  ["ENTERPRISE DEVELOPMENT","TRUEMPOWER","Build. Formalise. Finance. Grow.","Supporting youth- and women-led businesses with practical capabilities and pathways to growth."],
  ["ENVIRONMENTAL EDUCATION","EcoCITIZENS","Environmental learning in action.","Reached more than 2,000 students across seven schools through environmental education and community stewardship activities."],
  ["CIVIC PARTICIPATION","BUDESHI & citizen-led accountability","Communities informed. Institutions accountable.","Contributing to citizen-led public investment monitoring and social accountability, supporting community participation and scrutiny of public projects."],
  ["AGRICULTURE & CLIMATE RESILIENCE","Climate-smart agriculture","Better information. Stronger livelihoods.","Working with HEDA Resource Centre and the Nigerian Meteorological Agency (NiMet) on seasonal rainfall and climate information for farmers, alongside monitoring agricultural input distribution to rice farmers in Patigi LGA."]
];
function ProgrammesPage(){return <PageFrame eyebrow="PROGRAMMES & INITIATIVES" title={<>Purpose translated<br/>into <em>practical action.</em></>} lead="Our initiatives bring communities, partners and practical solutions together to strengthen livelihoods, resilience and accountability.">
  <section className="inner-content info-cards programme-page-cards">{initiatives.map(([tag,name,motto,desc])=><article key={name}><small>{tag}</small><h3>{name}</h3><b>{motto}</b><p>{desc}</p></article>)}</section>
  <section className="inner-content partner-page"><small>COLLABORATION & COMMUNITY ACTION</small><h2>Progress built <em>with others.</em></h2><div className="info-cards"><article><CloudSun/><h3>HEDA Resource Centre</h3><p>Collaboration on seasonal rainfall and climate information engagement for farmers.</p></article><article><Globe2/><h3>Nigerian Meteorological Agency (NiMet)</h3><p>Technical collaboration supporting seasonal rainfall and climate information for agricultural decision-making.</p></article><article><ClipboardCheck/><h3>BUDESHI</h3><p>Citizen-led public investment monitoring and accountability work, with community participation.</p></article><article><Handshake/><h3>Project TRUST</h3><p>Community engagement activities that support participation, dialogue and locally informed action.</p></article></div></section>
</PageFrame>}
function KnowledgePage(){return <PageFrame eyebrow="KNOWLEDGE & INSIGHT" title={<>Evidence that helps<br/><em>move us forward.</em></>} lead="Research, learning and strategic communications help communities and partners make informed decisions.">
  <section className="inner-content info-cards"><article><BookOpen/><small>RESEARCH & PUBLICATIONS</small><h3>Ideas, evidence and resources for inclusive development.</h3><p>Explore insights, programme learning and resources as they become available.</p></article><article><HeartPulse/><small>PUBLIC HEALTH</small><h3>Health equity through evidence and advocacy.</h3><p>Our public health work includes health financing, universal health coverage, reproductive, maternal, newborn, child and adolescent health, and health communications.</p></article><article><Users/><small>LEARNING & CAPACITY</small><h3>Practical knowledge. Shared openly.</h3><p>We value accessible information that supports better decisions and community action.</p></article></section>
</PageFrame>}
function ContactPage(){return <PageFrame eyebrow="CONTACT & PARTNERSHIPS" title={<>Let’s make progress<br/><em>possible, together.</em></>} lead="Whether you are a community organisation, development partner, business, researcher or volunteer, there is room to work together.">
  <section className="inner-content contact-page-grid"><div><h2>Connect with <em>TruORGANIC.</em></h2><p><MapPin/>121 Muritala Muhammed Way, First Floor, Olanrewaju Building, beside Polaris Bank, Post Office, Ilorin, Kwara State, Nigeria.</p><p><Mail/><a href="mailto:truorganicinitiative@gmail.com">truorganicinitiative@gmail.com</a></p><p><Globe2/><a href="https://wa.me/2347036305205" target="_blank" rel="noreferrer">WhatsApp: +234 703 630 5205</a></p></div><div className="contact-page-cta"><h3>Ready to collaborate?</h3><p>Tell us about your organisation, idea or area of interest. We welcome partnership, volunteer and programme enquiries.</p><a className="button" href="mailto:truorganicinitiative@gmail.com?subject=TruORGANIC%20website%20enquiry">Email TruORGANIC ↗</a><a className="whatsapp-button" href="https://wa.me/2347036305205" target="_blank" rel="noreferrer">Message us on WhatsApp ↗</a></div></section>
</PageFrame>}
export function SitePage({path}:{path:string}) {
  if(path==="/marketplace") return <><SiteHeader/><Marketplace/><SiteFooter/></>;
  if(path==="/about") return <AboutPage/>;
  if(path==="/focus") return <FocusPage/>;
  if(path==="/programmes") return <ProgrammesPage/>;
  if(path==="/knowledge") return <KnowledgePage/>;
  if(path==="/contact") return <ContactPage/>;
  return <PageFrame eyebrow="PAGE NOT FOUND" title={<>This page isn’t<br/><em>available.</em></>} lead="The page may have moved. Explore the TruORGANIC website from the home page."><section className="inner-content"><a className="button" href="/">Return home <ArrowRight size={15}/></a></section></PageFrame>;
}
