// Intake form definitions. Every form is plain data rendered by one shared component
// (components/intake/IntakeFormsView.jsx), so a form is changed here, never in the UI code.
//
// Form:  { id, name, summary, minutes, oneTime, badge, ticket, intro, steps, shareLink, overview }
// Step:  { id, title, description, showIf, fields }
// Field: { id, label, type, required, help, options, allowOther, maxLength, maxSelect, width, showIf }
//   type: text | email | url | textarea | radio | select | multiselect | checkbox | datetime | file | heading
//   width: "half" | "third" puts short fields side by side; the default is a full row.
//
// Questions that appear on more than one form (name, credentials, team, address) are defined once
// below and reused, so they read and behave the same everywhere.
//
// Conditional logic: a step or a field may carry `showIf: { field, equals }` or
// `showIf: { field, in: [...] }`. Hidden steps and fields are skipped, not validated and not saved.
//
// Help and description text supports a little markup: [label](url) links, **bold**, and lines
// starting with "- " as bullets.
//
// `ticket` is what the submission creates in HubSpot: the title is
// "[First name] [Last name] | <titleSuffix>", with AM category, sub-type and priority passed through.
//
// `badge` flags a form whose questions are not yet a verified copy of the source Google Form:
// "Needs review" = rebuilt from the response sheet's column headers (question wording is real;
// required flags, option lists and help text are best guesses); "Draft questions" = placeholders.

const YES_NO = ["Yes", "No"];
const HEADSHOT_LINK = "https://calendly.com/d/cpqd-n9r-3mb/virtual-headshot-farther";
const HEADSHOT_CHOICES = ["Yes, I will upload my current headshot to my folder.", "No, I have scheduled a new one using the link."];
const WANTS_CARDS = { field: "wants_cards", equals: "Yes" };
const CHAR_NOTE = "Questions are 115 characters max and answers are 375 characters max, including spaces and punctuation.";

const firstName = { id: "first_name", label: "First Name", type: "text", required: true, width: "half" };
const lastName = { id: "last_name", label: "Last Name", type: "text", required: true, width: "half" };

// Post-nominals as advisors have entered them on the onboarding and Google Business Profile
// forms, cleaned up and with their registration marks. Most common first, then alphabetical.
export const NONE = "None";
const CREDENTIALS = [
  NONE,
  "CFP®", "CFA®", "ChFC®", "CLU®", "CPA", "MBA", "JD", "EA", "AIF®", "CRPC®", "CEPA®", "RICP®", "CDFA®", "CPWA®",
  "AAMS®", "AEP®", "APMA®", "AWMA®", "CAIA®", "CAS®", "CBDA", "CDAA", "CEBS", "CeFT", "CExP", "CF2®", "CFEd™", "CFS",
  "CIMA®", "CIMC®", "CKA®", "CLTC", "CMFC®", "CMT®", "CPA/PFS", "CPFA®", "CPM®", "CRCS", "CREd", "CRPS", "CTFA",
  "CTS™", "CWS®", "FPQP®", "LUTCF®", "MSFE", "MSFP", "MSFS", "MS-Taxation", "NQPC™", "NSSA®", "PFP", "PhD", "RFC®",
  "RLP", "RMA®", "SE-AWMA®", "WMCP®",
];
const credentials = {
  id: "credentials",
  label: "Post-nominals / Credentials",
  type: "multiselect",
  required: true,
  options: CREDENTIALS,
  exclusive: NONE,
  allowOther: true,
  placeholder: "Search credentials, e.g. CFP",
  help: "Select every designation that should follow your name. Choose None if you have no post-nominals.",
};

const teamFields = [
  { id: "on_team", label: "Are you part of a team?", type: "radio", options: YES_NO, required: true, width: "half" },
  { id: "team_name", label: "Team Name", type: "text", required: true, width: "half", showIf: { field: "on_team", equals: "Yes" } },
];

const US_STATES = ["AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY"];

const GBP_ADDRESS = ["1. Farther Office", "2. Separate Office (outside of my residence)", "3. Personal Residence"];
const addressFields = (prefix, showIf) => [
  { id: `${prefix}_address_1`, label: "Address 1", type: "text", width: "half", showIf },
  { id: `${prefix}_address_2`, label: "Address 2", type: "text", width: "half", showIf },
  { id: `${prefix}_city`, label: "City", type: "text", width: "third", showIf },
  { id: `${prefix}_state`, label: "State", type: "select", options: US_STATES, width: "third", showIf },
  { id: `${prefix}_zip`, label: "Zip Code", type: "text", width: "third", showIf },
];

const faq = (n, question, answer) => ({
  id: `faq_${n}`,
  label: `FAQ #${n}`,
  type: "textarea",
  maxLength: 490,
  help: `**${question}**\n\n${answer}\n\n${CHAR_NOTE}`,
});

export const INTAKE_FORMS = [
  {
    id: "onboarding",
    name: "Marketing Onboarding",
    summary: "Everything Advisor Marketing needs for your launch: bio, headshot, profile page details, FAQs and business cards.",
    minutes: 20,
    oneTime: true,
    // Sent to incoming advisors as a direct link, so it opens on its own branded page
    // (/forms/onboarding) with this overview at the top instead of inside the app.
    shareLink: true,
    overview: {
      title: "Marketing Onboarding Form",
      purpose: "Welcome to Farther! This form collects what Advisor Marketing needs to prepare your launch: your bio, headshot, profile page details and business cards.",
      next: [
        "Advisor Marketing receives your answers as soon as you submit.",
        "The team drafts your profile page and Day 1 materials and sends you proofs to approve.",
        "We will reach out if anything else is needed.",
      ],
      contact: "advisormarketingrequests@farther.com",
    },
    ticket: { titleSuffix: "New Advisor Onboarding Submission", category: "Advisor Onboarding", subType: "Prep Onboarding Materials", priority: "High" },
    intro: "Welcome to Farther!\n\nThis form contains marketing-related onboarding items that are **essential** to your successful launch at Farther, including bios, headshots, business cards, meeting link and related branding elements.\n\nFor any questions related to this form, please reach out to Advisor Marketing at [advisormarketingrequests@farther.com](mailto:advisormarketingrequests@farther.com).",
    steps: [
      {
        id: "about",
        title: "About you",
        fields: [
          firstName,
          lastName,
          credentials,
          ...teamFields,
          { id: "website", label: "If you operate an active website, please provide the full URL below.", type: "text" },
        ],
      },
      {
        id: "headshots",
        title: "Headshots",
        description: `If you would like to take a new professional headshot, **please use [this scheduling link](${HEADSHOT_LINK}) to book your headshot session.**`,
        fields: [
          {
            id: "previous_headshot",
            label: "Do you want to use a previous headshot?",
            type: "radio",
            required: true,
            options: HEADSHOT_CHOICES,
            help: `If yes, upload your current high-resolution headshot to your onboarding folder (linked in the original email).\n\nIf not, please book a headshot using [this scheduling link](${HEADSHOT_LINK}). **Please upload your completed new headshot to your onboarding folder.**\n\nFor headshots:\n- These pictures will be used for your branding and internal Farther channels\n- Please have someone else available to hold the phone\n- Attire is business casual, or formal depending on your comfort level\n- White or neutral background to stand in front of\n- The photoshoot will be via Zoom and the photographer will direct you\n- Once booked, you will receive a link and confirmation email from Billy Cole (the photographer)\n- The photographer will send you the completed pictures within 2-5 business days`,
          },
          { id: "headshot_appointment", label: "If you scheduled an appointment for a new headshot, what day and time is it?", type: "datetime", showIf: { field: "previous_headshot", equals: HEADSHOT_CHOICES[1] } },
        ],
      },
      {
        id: "bio",
        title: "Professional Bio",
        description: "Use the questions below to submit your qualifications, experience, and bio for your official advisor profile page (launching Day 1) and your Farther marketing materials.\n\nNote: The Advisor Marketing Team will review and edit all content as needed prior to launch to ensure it meets brand standards.\n\n**The prompts will walk you through what information we need. Please enter into the spaces provided below.**",
        fields: [
          {
            id: "qualifications",
            label: "Qualifications & Experience",
            type: "textarea",
            required: true,
            help: "Maximum of 3 bullet points.\n\nSample Qualifications & Experience:\n- MS in Finance, Columbia University\n- Accredited Investment Fiduciary®, Accredited Estate Planner®\n- Certificate in Business Succession Planning, Certified Family Business Specialist",
          },
          {
            id: "full_bio",
            label: "Full Bio",
            type: "textarea",
            required: true,
            rows: 8,
            maxLength: 1300,
            help: "- Character limit of 1300 characters, including spacing and punctuation\n- Paragraph 1: A few sentences about length of experience and personal approach.\n- Paragraph 2: More information about experience and qualifications.\n- Paragraph 3: Personal information about location, family, favorite hobbies, etc.",
          },
          { id: "joining_as_advisor", label: "Are you joining Farther as an advisor?", type: "select", options: YES_NO, required: true },
        ],
      },
      {
        id: "contact",
        title: "Advisor Contact Information",
        showIf: { field: "joining_as_advisor", equals: "Yes" },
        description: "We need your contact information to showcase on our webpages.\n\nThis information will be showcased across the following materials:\n- Advisor Webpage\n- Farther App\n- Day 1 Marketing Materials",
        fields: [
          {
            id: "linkedin_url",
            label: "Custom LinkedIn URL",
            type: "text",
            required: true,
            help: "LinkedIn automatically changes your profile URL when an update is made to your profile name on LinkedIn.\n\nTo avoid broken links in the future, please create a custom LinkedIn URL and add it below.\n\nFollow [these steps](https://www.linkedin.com/help/linkedin/answer/a542685/manage-your-public-profile-url?lang=en) to create your custom LinkedIn URL.",
          },
          { id: "city_state", label: "Current City, State", type: "text", required: true },
          { id: "email_on_webpage", label: "Do you want your Farther email on your webpage?", type: "radio", options: YES_NO, required: true, width: "half" },
          { id: "phone_on_webpage", label: "Do you want your Farther phone number on your webpage?", type: "radio", options: YES_NO, required: true, width: "half" },
        ],
      },
      {
        id: "details",
        title: "Detailed Information",
        showIf: { field: "joining_as_advisor", equals: "Yes" },
        description: "We need information on your areas of expertise, your financial philosophy, and the types of clients you work with.\n\nThis information will be showcased across the following materials:\n- Advisor Profile Webpage\n- Day 1 Marketing Materials",
        fields: [
          {
            id: "approach_statement",
            label: "Personal Approach Statement",
            type: "textarea",
            required: true,
            rows: 2,
            maxLength: 60,
            help: "Think of your Personal Approach Statement as your **\"professional headline\"**: a single, bold sentence that clarifies your financial philosophy so prospective clients immediately understand the unique value you bring to their financial lives. *This section isn't visible on your profile page yet, but it will be published in the near future.\n\n**Examples:**\n- Optimizing Wealth for the Modern Corporate Executive\n- Securing Your Legacy Through Values-Based Planning\n- Strategic Wealth Growth for High-Earning Innovators\n\n**Character Count: 60 characters max including spaces and punctuation**",
          },
          {
            id: "approach_summary",
            label: "Personal Approach Summary",
            type: "textarea",
            required: true,
            maxLength: 280,
            help: "This section is designed to summarize your unique wealth management philosophy and provide a compelling **\"elevator pitch\"** that highlights your expertise and personal brand. *This section isn't visible on your profile page yet, but it will be published in the near future.\n\n**Examples:**\n- High earnings shouldn't mean high stress. I partner with busy professionals to simplify complex financial lives. By integrating tax-loss harvesting with aggressive growth strategies, I ensure your capital is optimized today while building a foundation for tomorrow.\n- Wealth is about more than numbers; it's about the impact you leave behind. I help families transition from \"earning\" to \"living,\" focusing on estate strategies and tax-smart distributions that protect your lifestyle while ensuring your assets reach the next generation.\n\n**Character Count: 280 characters max including spaces and punctuation**",
          },
          { id: "years_experience", label: "Years of Professional Experience", type: "text", required: true, width: "half" },
          {
            id: "expertise",
            label: "Areas of Expertise",
            type: "checkbox",
            required: true,
            maxSelect: 5,
            allowOther: true,
            help: "Select up to 5 different areas of expertise that best describes your background.",
            options: ["Goal Alignment", "Tax Strategies", "Asset Allocation", "Equity Compensation", "Retirement Planning", "Philanthropy", "Estate Planning", "Real Estate Strategies", "Tuition Planning", "Life Insurance"],
          },
          {
            id: "client_focus",
            label: "Client Focus",
            type: "checkbox",
            required: true,
            maxSelect: 4,
            allowOther: true,
            help: "Select up to 4 different client focus areas that best describes your target audience.",
            options: ["Corporate Executives", "Corporate Employees", "Entrepreneurs + Small Business Owners", "Expatriates", "Healthcare Professionals", "Institutions", "Military & Veterans", "Multi-generational Families", "Plan Sponsor and 401k Plans", "Pre-retirees", "Tech Professionals", "Widows & Widowers"],
          },
          { id: "audience_relevance", label: "What makes you relevant to these audiences?", type: "textarea" },
          { id: "why_farther", label: "What attracted you to Farther, and how does our platform align with your goals? What excites you most?", type: "textarea" },
          { id: "profile_notes", label: "Please provide any further information or questions you may have regarding your advisor profile page.", type: "textarea" },
        ],
      },
      {
        id: "faqs",
        title: "Profile Page FAQs",
        showIf: { field: "joining_as_advisor", equals: "Yes" },
        description: "The following FAQs live on your profile webpage.\n\nYou can customize the questions and answers to reflect your unique practice and expertise. This is optional.\n\n*Your customized FAQs will not be visible on your profile page yet, but will be published in the near future.",
        fields: [
          faq(1, "What's the first step to getting started, and what should I expect during our first conversation?", "Start by scheduling a discovery call. Think of it as a mutual interview, not a sales pitch. We'll explore your goals, assets, and financial vision. If we're the right fit, our Concierge Team seamlessly handles setup and transfers, ensuring a smooth, tax-efficient transition from day one."),
          faq(2, "As a fiduciary, how are your investment incentives legally aligned with my personal success?", "Farther advisors act in your best interest and are fiduciaries. We've eliminated commissions to remove conflicts and use a simple, transparent fee structure. Our growth depends directly on your success: we thrive only when your wealth does."),
          faq(3, "How does your proprietary technology enhance, rather than replace, human investment expertise?", "Our technology amplifies, not replaces, human expertise. The platform manages daily precision tasks, freeing your advisor to focus on strategy and nuance. This blend of advanced automation and human insight ensures your wealth benefits from both innovation and personal guidance."),
          faq(4, "How do I know my information and my wealth are safe on Farther's platform?", "Farther's platform uses advanced encryption, continuous monitoring, and a proprietary vault architecture engineered for maximum data integrity. Backed by leading global tech investors like Alphabet's CapitalG, our systems are designed and vetted to keep your wealth safe."),
          faq(5, "How do you coordinate my entire financial life, from taxes and estate planning to my complex investments, in one place?", "Farther acts as your wealth's central hub. Our unified platform brings all your accounts together, while your dedicated advisor orchestrates your investment, tax, and estate strategies. The result is a seamless, proactive, and fully coordinated approach to managing every part of your financial life."),
        ],
      },
      {
        id: "cards",
        title: "Business Cards and Feedback",
        showIf: { field: "joining_as_advisor", equals: "Yes" },
        description: "- The Advisor Marketing Team covers the cost of the first 200 business cards for advisors.\n- Please see these links for our business card template: [Front](https://drive.google.com/file/d/1PBYF0XYz8Xm6CAJOFJ6avrGfiSduPiIL/view?usp=drive_link) + [Back](https://drive.google.com/file/d/1tHbck86Z782UaYYuwAVgevK4KBI2Vndt/view?usp=drive_link).\n- You will receive a proof of the card design to approve.\n- Once you have approved the card design, we will order your initial 200 complimentary cards.\n- Please note that any subsequent card orders or reprints will be your financial responsibility.",
        fields: [
          { id: "wants_cards", label: "Do you want business cards?", type: "radio", options: YES_NO, required: true, width: "half" },
          { id: "insurance_number", label: "Insurance Number (For California Licensees)", type: "text", width: "half", showIf: WANTS_CARDS },
          { id: "ship_heading", type: "heading", label: "Shipping Address", help: "Kindly enter your shipping address if you are ordering business cards.", showIf: WANTS_CARDS },
          ...addressFields("ship", WANTS_CARDS),
          { id: "feedback", label: "Comments for the Marketing team", type: "textarea", rows: 3, help: "Optional. Share anything that would be helpful, and let us know if you would like to set up a meeting with the Marketing team to discuss resources and tools during your onboarding." },
        ],
      },
    ],
  },

  {
    id: "client-newsletter",
    name: "Monthly Client Newsletter Opt-In",
    summary: "Opt in to have Farther's monthly client newsletter sent to your clients on your behalf.",
    minutes: 1,
    oneTime: true,
    badge: "Needs review",
    ticket: { titleSuffix: "Monthly Client Newsletter Opt-In", category: "Hubspot + Email", subType: "Add advisor to monthly newsletter subscription", priority: "Low" },
    intro: "Opt in to the monthly client newsletter. Advisor Marketing will add you to the subscription and confirm once you are set up.",
    steps: [
      {
        id: "main",
        title: "Newsletter opt-in",
        fields: [
          firstName,
          lastName,
          { id: "opt_in_clients", label: "Do you want to opt-in your clients to the monthly newsletter?", type: "radio", options: YES_NO, required: true },
        ],
      },
    ],
  },

  {
    id: "gbp",
    name: "Google Business Profile Opt-In",
    summary: "Have Advisor Marketing set up and manage a Google Business Profile for your practice.",
    minutes: 10,
    oneTime: true,
    badge: "Needs review",
    ticket: { titleSuffix: "Google Business Profile Opt-In", category: "Publishing / Posting", subType: "Google Business Profile set up", priority: "Low" },
    intro: "A Google Business Profile helps clients and prospects find you in Google Search and Maps. Tell us how your practice should appear and we will handle the set-up.",
    steps: [
      {
        id: "about",
        title: "About you",
        fields: [
          firstName,
          lastName,
          { id: "business_name", label: "Business Name", type: "text", required: true },
          credentials,
          ...teamFields,
          { id: "zoom_phone", label: "Zoom Phone Number", type: "text", required: true, width: "half" },
          { id: "show_phone", label: "Would you like your phone number to be displayed on the listing?", type: "radio", options: YES_NO, required: true, width: "half" },
          { id: "linkedin_url", label: "LinkedIn URL", type: "text", width: "half" },
          { id: "crd_number", label: "CRD Number", type: "text", required: true, width: "half" },
        ],
      },
      {
        id: "address",
        title: "Address",
        fields: [
          { id: "address_type", label: "Address", type: "radio", required: true, options: GBP_ADDRESS },
          { id: "farther_office", label: "Which Farther office?", type: "text", showIf: { field: "address_type", equals: GBP_ADDRESS[0] } },
          { id: "show_full_address", label: "Do you want your full office address to be displayed on the listing?", type: "radio", options: YES_NO, showIf: { field: "address_type", in: [GBP_ADDRESS[0], GBP_ADDRESS[1]] } },
          ...addressFields("office", { field: "address_type", equals: GBP_ADDRESS[1] }),
          ...addressFields("home", { field: "address_type", equals: GBP_ADDRESS[2] }),
          { id: "proof_of_address", label: "Upload proof of address", type: "file" },
          { id: "sec_file_link", label: "Link to SEC file", type: "text" },
        ],
      },
      {
        id: "listing",
        title: "Listing details",
        fields: [
          { id: "locations_served", label: "Locations Served", type: "text", width: "half" },
          { id: "area_served", label: "Area Served", type: "text", width: "half" },
          { id: "service_areas", label: "Professional Service Areas", type: "textarea", rows: 3, help: "Select up to five of the following Service Areas that showcase your main professional services." },
          { id: "business_hours", label: "Business Hours", type: "textarea", rows: 2, help: "The default business hours are M-F, 9AM-5PM local time. If your business hours are different, please list those hours below." },
          {
            id: "photos",
            label: "Photos of Business",
            type: "file",
            accept: "image/*",
            help: "GBP performance is significantly enhanced when your listing includes multiple, well-shot photographs of your office space, both interior and exterior shots. These photos should include, if possible:\n- Professional Headshot\n- The Support Team: Photos of your office manager/staff/whole team\n- If team has an office: Building's exterior including the signage\n- Wide-angle shots of your lobby, seating areas, or workspace (includes home office)\n- \"In-Session\" Shot: A staged (but natural-looking) photo of an advisor pointing at a tablet or paper while talking to a \"client\" (use a model or staff member)",
          },
        ],
      },
    ],
  },

  {
    id: "fam-quarterly",
    name: "FAM Quarterly Newsletter Opt-In",
    summary: "Opt in to send Farther Asset Management's quarterly trade rationales to your clients.",
    minutes: 1,
    oneTime: true,
    badge: "Needs review",
    ticket: { titleSuffix: "FAM Newsletter Opt-In", category: "Hubspot + Email", subType: "Add advisor to FAM newsletter", priority: "Low" },
    intro: "Farther Asset Management publishes quarterly trade rationales. Opt in here and Advisor Marketing will add you to the FAM newsletter.",
    steps: [
      {
        id: "main",
        title: "FAM newsletter opt-in",
        fields: [
          firstName,
          lastName,
          { id: "opt_in_clients", label: "Do you want to opt-in your clients to the FAM quarterly trade rationales?", type: "radio", options: YES_NO, required: true },
          { id: "opt_in_self", label: "Do you want to opt-in yourself to receive the FAM quarterly trade rationales?", type: "radio", options: YES_NO },
        ],
      },
    ],
  },

  {
    id: "add-prospects",
    name: "Add Prospects to Newsletter",
    summary: "Add new prospects to your newsletter distribution list. Submit this as often as you need.",
    minutes: 3,
    oneTime: false,
    // Repeatable forms never read as "done": the card keeps its action and links to a running
    // list of what has been sent so far, shown with these answer columns.
    repeat: {
      action: "Add a prospect",
      again: "Add another prospect",
      historyTitle: "Prospects you've added",
      historyLink: (n) => `View the ${n === 1 ? "prospect" : `${n} prospects`} you've added`,
      columns: [
        { field: "prospect_email", label: "Prospect" },
        { field: "prospect_relationship", label: "How you know them" },
        { field: "prospect_consent", label: "Agreed to receive" },
      ],
    },
    badge: "Needs review",
    ticket: { titleSuffix: "Add Prospect To Newsletter", category: "Hubspot + Email", subType: "Manage newsletter distribution list", priority: "Low" },
    intro: "Send us the prospects you would like added to your newsletter distribution list. You can submit this form any time you have new names.",
    steps: [
      {
        id: "main",
        title: "Prospect details",
        fields: [
          { ...firstName, label: "Advisor First Name" },
          { ...lastName, label: "Advisor Last Name" },
          { id: "prospects_in_hubspot", label: "Have all of your prospects been added to your HubSpot account?", type: "radio", options: YES_NO, required: true, width: "half" },
          { id: "followed_steps", label: "Have you followed the steps to add all of the prospects in HubSpot?", type: "radio", options: YES_NO, required: true, width: "half" },
          { id: "prospect_hubspot_url", label: "Prospect HubSpot Contact URL", type: "text", width: "half" },
          { id: "prospect_email", label: "Prospect Email Address", type: "text", width: "half" },
          { id: "prospect_relationship", label: "How do you know this prospect?", type: "text" },
          { id: "prospect_consent", label: "Has the prospect agreed to receive the newsletters/engage in further communications?", type: "radio", options: YES_NO, required: true },
          { id: "bulk_upload", label: "Prospect Information Spreadsheet Template: Bulk Uploads", type: "file", accept: ".csv,.xlsx,.xls" },
        ],
      },
    ],
  },

  {
    id: "hubspot-meeting-link",
    name: "HubSpot Meeting Link",
    summary: "Request a personalized HubSpot meeting link so clients and prospects can book time with you.",
    minutes: 3,
    oneTime: true,
    badge: "Draft questions",
    ticket: { titleSuffix: "HubSpot Meeting Link Personalization", category: "Hubspot + Email", subType: "HubSpot meeting link personalization", priority: "Low" },
    intro: "Tell us how you would like your HubSpot meeting link set up and Advisor Marketing will build it for you.",
    steps: [
      {
        id: "main",
        title: "Meeting link preferences",
        fields: [
          firstName,
          lastName,
          { id: "durations", label: "Which meeting lengths should be offered?", type: "checkbox", options: ["15 minutes", "30 minutes", "45 minutes", "60 minutes"], required: true },
          { id: "format", label: "How do you prefer to meet?", type: "radio", options: ["Zoom", "Phone", "In person"], allowOther: true, required: true },
          { id: "availability", label: "Days and hours you are available for meetings", type: "textarea", rows: 2 },
          { id: "headshot", label: "Headshot for your booking page (optional)", type: "file", accept: "image/*" },
        ],
      },
    ],
  },

  {
    id: "non-advisor-onboarding",
    name: "Non-Advisor Marketing Onboarding",
    summary: "For team members who are not advisors: your bio and headshot for client experience materials.",
    minutes: 8,
    oneTime: true,
    ticket: { titleSuffix: "Non-Advisor Marketing Onboarding Submission", category: "Internal task", subType: "", priority: "Low" },
    intro: "Welcome to Farther!\n\nThis form contains marketing-related onboarding items that are essential to your launch at Farther, including your bio and headshot.\n\nFor any questions related to this form, please reach out to the Advisor Marketing team at [advisormarketingrequests@farther.com](mailto:advisormarketingrequests@farther.com).",
    steps: [
      {
        id: "about",
        title: "About you",
        fields: [firstName, lastName],
      },
      {
        id: "headshots",
        title: "Headshots",
        description: `If you would like to take a new professional headshot, **please use [this scheduling link](${HEADSHOT_LINK}) to book your headshot session.**`,
        fields: [
          {
            id: "previous_headshot",
            label: "Do you want to use a previous headshot?",
            type: "radio",
            required: true,
            options: HEADSHOT_CHOICES,
            help: `If yes, upload your current high-resolution headshot to [this folder](https://drive.google.com/drive/folders/1h-nNeIwDuTNWlWvkhhcGVQCW2avbqa_r?usp=sharing).\n\nIf not, please book a headshot using [this scheduling link](${HEADSHOT_LINK}).\n\nFor headshots:\n- These pictures will be used for your branding and internal Farther channels.\n- Please have someone else available to hold the phone/camera.\n- Attire is business casual, or formal depending on your comfort level.\n- White or neutral background to stand in front of.\n- The photoshoot will take place via Zoom, and our photographer will be directing you and the person holding your phone/camera.\n- Once booked, you will receive a link and confirmation email from Billy Cole (our photographer).\n- The photographer will send you the completed pictures within 2-5 business days.`,
          },
          { id: "headshot_appointment", label: "If you scheduled an appointment for a new headshot, what day and time is it?", type: "datetime", showIf: { field: "previous_headshot", equals: HEADSHOT_CHOICES[1] } },
        ],
      },
      {
        id: "bio",
        title: "Client Experience Team Member Bio",
        description: "We need your bio information to showcase on our client experience one-pagers for clients and advisors.\n\nThis information will be showcased across our Client Experience One-Pagers and Advisor Client Materials (if applicable). The information you enter will be reviewed and edited, as necessary, by our Marketing Team.\n\nThe prompts will walk you through what information we need. Please enter into the spaces provided below.",
        fields: [
          {
            id: "qualifications",
            label: "Qualifications & Experience",
            type: "textarea",
            required: true,
            help: "Maximum of 4 bullet points.\n\nSample Qualifications & Experience:\n- BS in Finance, American University\n- MS in Finance, Columbia University\n- Accredited Investment Fiduciary®, Accredited Estate Planner®\n- Certificate in Business Succession Planning, Certified Family Business Specialist",
          },
          {
            id: "full_bio",
            label: "Full Bio",
            type: "textarea",
            required: true,
            rows: 8,
            maxLength: 900,
            help: "- Paragraph 1: A few sentences about length of experience and personal approach.\n- Paragraph 2: More information about experience and qualifications.\n- Paragraph 3: Personal information about location, family, favorite hobbies, etc.",
          },
        ],
      },
    ],
  },
];

export const getForm = (id) => INTAKE_FORMS.find((f) => f.id === id) || null;

// --- Conditional logic -------------------------------------------------------------------

export function isVisible(item, answers) {
  const rule = item.showIf;
  if (!rule) return true;
  const value = answers[rule.field];
  const has = (v) => (Array.isArray(value) ? value.includes(v) : value === v);
  if ("equals" in rule) return has(rule.equals);
  if (Array.isArray(rule.in)) return rule.in.some(has);
  return true;
}

export const visibleSteps = (form, answers) => form.steps.filter((s) => isVisible(s, answers));
export const visibleFields = (step, answers) => step.fields.filter((f) => isVisible(f, answers));
export const isQuestion = (f) => f.type !== "heading";
export const questionCount = (form) => form.steps.reduce((n, s) => n + s.fields.filter(isQuestion).length, 0);

export const OTHER = "__other__";

// The answer as it would land in a spreadsheet cell.
export function answerText(field, answers) {
  const v = answers[field.id];
  const other = (answers[`${field.id}__other`] || "").trim();
  const swap = (x) => (x === OTHER ? other || "Other" : x);
  if (v == null || v === "") return "";
  if (Array.isArray(v)) return v.map(swap).join(", ");
  if (field.type === "file") return v.name || "";
  if (field.type === "datetime") {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
  }
  return swap(v);
}

export function validateField(field, answers) {
  if (!isQuestion(field)) return "";
  const v = answers[field.id];
  const empty = v == null || v === "" || (Array.isArray(v) && v.length === 0);
  if (field.required && empty) return "This question is required.";
  if (empty) return "";
  const picked = Array.isArray(v) ? v : [v];
  if (picked.includes(OTHER) && !(answers[`${field.id}__other`] || "").trim()) return "Please describe your \"Other\" answer.";
  if (field.maxLength && typeof v === "string" && v.length > field.maxLength) return `Please keep this to ${field.maxLength} characters or fewer.`;
  if (field.maxSelect && Array.isArray(v) && v.length > field.maxSelect) return `Please select no more than ${field.maxSelect}.`;
  return "";
}
