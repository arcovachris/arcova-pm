// Static sample data for the Admin performance charts. Replace with real queries later: each
// ticket needs a submission date, a start date, and the time it spent in each status.
export const STATUS_KEYS = ["notStarted", "inProgress", "blocked", "inReview", "complete"];
export const STATUS_LABELS = { notStarted: "Not Started", inProgress: "In Progress", blocked: "Blocked", inReview: "In Review", complete: "Complete" };

// Tickets grouped by the week they were submitted (week commencing).
export const WEEKS = ["Sep 14", "Sep 21", "Sep 28", "Oct 5", "Oct 12", "Oct 19", "Oct 26", "Nov 2", "Nov 9", "Nov 16", "Nov 23", "Nov 30"];
export const SUBMITTED = [8, 11, 9, 14, 12, 10, 15, 13, 11, 16, 14, 12];

// Average days each week's tickets spent in each status. Not Started is the wait between
// submission and the work starting.
export const DAYS_BY_WEEK = {
  notStarted: [2.8, 3.1, 2.6, 3.4, 3.0, 2.7, 3.8, 3.2, 2.9, 3.5, 2.6, 2.4],
  inProgress: [4.2, 4.6, 4.0, 5.1, 4.8, 4.3, 5.5, 4.9, 4.4, 5.2, 4.1, 3.9],
  blocked: [0.8, 1.4, 0.6, 1.9, 1.2, 0.9, 2.3, 1.5, 1.0, 1.8, 0.7, 0.5],
  inReview: [1.5, 1.7, 1.4, 2.0, 1.8, 1.5, 2.2, 1.9, 1.6, 2.0, 1.4, 1.3],
  complete: [0.6, 0.5, 0.7, 0.6, 0.5, 0.6, 0.7, 0.5, 0.6, 0.5, 0.6, 0.5],
};

// Same measures grouped by ticket type.
export const TYPES = ["Advisor Onboarding", "Personalized Materials", "Blog Post", "Partner Webinar", "Other"];
export const DAYS_BY_TYPE = {
  notStarted: [2.1, 3.4, 4.2, 2.8, 3.0],
  inProgress: [3.8, 5.6, 6.1, 4.4, 4.0],
  blocked: [0.6, 1.8, 1.1, 0.9, 0.7],
  inReview: [1.1, 2.4, 1.9, 1.5, 1.2],
  complete: [0.4, 0.7, 0.5, 0.6, 0.5],
};

export const avg = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;
export const sum = (arr) => arr.reduce((a, b) => a + b, 0);
