// The Client Brochure master, as structured content: 12 slides, each a list of text blocks.
// Text is taken from "202612_Client Brochure (Customizable)". Slides 10 and 11 hold no text of
// their own here; they are filled from the advisor's record. The real advisor details that sit
// on slide 10 of the source deck are deliberately not copied.
//
// Locks work on blocks, not only whole slides: a disclosure sentence stays locked even when the
// rest of its slide can be edited on the revise path.
//   slide.locked  -> the slide cannot be removed or edited
//   block.locked  -> that block cannot be edited
const b = (id, role, text, locked) => ({ id, role, text, locked: !!locked });

export const BROCHURE_SLIDES = [
  { id: "s1", n: 1, kind: "cover", label: "Cover", locked: true, blocks: [
    b("title", "title", "Your future prosperity starts today"), b("foot", "foot", "farther.com"),
  ] },
  { id: "s2", n: 2, kind: "content", label: "Why Farther", blocks: [
    b("eyebrow", "eyebrow", "WHY FARTHER"),
    b("title", "title", "Your finances in one place, with an advisor beside you"),
    b("body", "body", "You benefit from an experienced advisor and technology that shows your accounts in one place and handles the paperwork. You get a plan built around your goals."),
    b("h1", "h", "A plan for where you want to go"),
    b("t1", "t", "Your advisor maps where you are today and where you want to go, then builds the steps between. Your plan covers areas such as retirement, tax strategy, and your estate, and your advisor updates it as your life changes."),
    b("h2", "h", "See your finances in one view"),
    b("t2", "t", "Your accounts, documents, and plan are available in one view, and technology handles routine paperwork so your advisor can focus on working with you."),
  ] },
  { id: "s3", n: 3, kind: "content", label: "Your advisor", blocks: [
    b("eyebrow", "eyebrow", "YOUR ADVISOR"),
    b("title", "title", "An experienced advisor who has time for you"),
    b("body", "body", "Your advisor is your first call when you have a question about your plan or a decision you’re weighing."),
    b("lt", "listTitle", "What you can expect:"),
    b("l1", "li", "A financial plan built around your goals"),
    b("l2", "li", "Direct answers when you ask what to do next"),
    b("l3", "li", "Your advisor is a call, message, or click away"),
    b("l4", "li", "A client experience team that handles onboarding and transfers"),
  ] },
  { id: "s4", n: 4, kind: "content", label: "Your platform", blocks: [
    b("eyebrow", "eyebrow", "YOUR PLATFORM"),
    b("title", "title", "Your finances in one place, easy to use"),
    b("body", "body", "The Farther platform brings your accounts, documents, and plan together, with the features you need."),
    b("h1", "h", "See your accounts at once"), b("t1", "t", "Your accounts and plan in one view."),
    b("h2", "h", "Find answers when you need them"), b("t2", "t", "Look up balances and documents any time."),
    b("h3", "h", "Stay in touch"), b("t3", "t", "Message your team, store documents, and take action on your financial plan."),
  ] },
  { id: "s5", n: 5, kind: "content", label: "Our services", blocks: [
    b("eyebrow", "eyebrow", "OUR SERVICES"),
    b("title", "title", "Planning for the milestones ahead of you"),
    b("body", "body", "Whether you’re planning a new vacation home or what you leave the next generation, your advisor works with you on the areas below."),
    ...["Goal alignment", "Investment tax strategies", "Asset allocation", "Equity compensation", "Philanthropy", "Retirement planning", "Estate planning", "Real estate strategies", "Tuition planning", "Life insurance*"].map((t, i) => b(`g${i + 1}`, "grid", t, t.endsWith("*"))),
    b("fn", "footnote", "*Farther Insurance Group (FIG) and its licensed individuals may receive commissions from carriers, which creates a conflict of interest, and clients are under no obligation to purchase insurance through FIG.", true),
  ] },
  { id: "s6", n: 6, kind: "logos", label: "Custodians and partners", locked: true, blocks: [
    b("eyebrow", "eyebrow", "OUR CUSTODIANS AND PARTNERS"),
    b("c", "logoRow", "Custodians|3"), b("p", "logoRow", "Examples of industry partners|15"),
  ] },
  { id: "s7", n: 7, kind: "content", label: "Investment philosophy", blocks: [
    b("eyebrow", "eyebrow", "OUR INVESTMENT PHILOSOPHY"),
    b("title", "title", "Investments that move your money in the right direction"),
    b("h1", "h", "Planning led design"),
    b("t1", "t", "We believe that planning is the bedrock of intelligent portfolio design. We tailor investments to your specific goals and needs, balancing the short- and long-term. As you check off your goals, we adjust your plan and portfolio to grow with you"),
    b("h2", "h", "Sophisticated tax strategies"),
    b("t2", "t", "How you invest can have as big of an effect as what you invest in. We focus on getting the most out of every dollar: utilizing tax-managed investments, cascading new funds across tax-advantaged accounts first, and implementing strategies to mitigate estate taxes."),
    b("h3", "h", "We don’t set it and forget it."),
    b("t3", "t", "We continuously monitor the market and evaluate adjustments to your portfolios. We dynamically rebalance to remain on target and we reallocate in consultation with asset managers."),
  ] },
  { id: "s8", n: 8, kind: "content", label: "Alternative investments", blocks: [
    b("eyebrow", "eyebrow", "OUR SERVICES"),
    b("title", "title", "Access to investments beyond stocks and bonds"),
    b("body", "body", "Your advisor is not limited to a set list of proprietary products, so alternatives can be considered when they fit your goals. Alternative investments can be illiquid, carry higher fees, and may not suit every investor. Availability depends on eligibility, please consult with your advisor.", true),
    b("g1", "grid", "ESG and social impact funds"), b("g2", "grid", "Private equity, venture capital, and hedge funds"),
    b("g3", "grid", "Pre-IPO shares"), b("g4", "grid", "Art and fine wines & spirits"),
  ] },
  { id: "s9", n: 9, kind: "content", label: "Getting started", blocks: [
    b("eyebrow", "eyebrow", "OUR SERVICES"),
    b("title", "title", "Getting started takes three steps"),
    b("body", "body", "Our client experience team handles the details, from gathering information to transferring your assets."),
    b("l1", "li", "Step 1  Connect with an advisor for an initial conversation"),
    b("l2", "li", "Step 2  Create your profile and upload statements"),
    b("l3", "li", "Step 3  Work with your advisor to start building your financial plan"),
  ] },
  { id: "s10", n: 10, kind: "advisor", label: "Your advisor (personalized)", locked: true, blocks: [] },
  { id: "s11", n: 11, kind: "team", label: "Your team (personalized)", locked: true, blocks: [] },
  { id: "s12", n: 12, kind: "disclosure", label: "Disclosure", locked: true, blocks: [
    b("text", "disclosure", "Advisory services are provided by Farther Finance Advisors, LLC (“FFA”) and Farther Asset Management, LLC (“FAM”), SEC-registered investment advisers. Securities are offered through Farther Securities, LLC (“FS”), Member FINRA/SIPC. Insurance products are offered through Farther Insurance Group, LLC (“FIG”), a licensed insurance agency. These entities are affiliated through common ownership. Insurance products are not deposits, are not FDIC-insured, and are not guaranteed by any Farther entity. Investing involves risk, including loss of principal. Past performance is not indicative of future results. Please review the Form CRS for FFA, FAM, and FS.", true),
  ] },
];

// Slides from other approved library pieces that an advisor may add on the revise path.
// These two are invented examples; each carries the ID of the piece it comes from.
export const EXTRA_SLIDES = [
  { id: "x1", kind: "content", title: "Planning for business owners", source: "BIZOWNER-20261014-v1", locked: true, blocks: [
    b("eyebrow", "eyebrow", "FOR BUSINESS OWNERS"),
    b("title", "title", "Planning for business owners"),
    b("body", "body", "Your advisor works alongside your attorney and accountant on the decisions that come with owning a business."),
    b("l1", "li", "Succession and exit planning"), b("l2", "li", "Retirement plans for you and your team"), b("l3", "li", "Coordinating business and personal cash flow"),
  ] },
  { id: "x2", kind: "content", title: "Planning for the next generation", source: "NEXTGEN-20260818-v2", locked: true, blocks: [
    b("eyebrow", "eyebrow", "FOR FAMILIES"),
    b("title", "title", "Planning for the next generation"),
    b("body", "body", "Bring your family into the conversation when you are ready, with a plan that covers what you pass on and how."),
    b("l1", "li", "Family meetings led by your advisor"), b("l2", "li", "Education funding"), b("l3", "li", "Working with your estate attorney"),
  ] },
];
