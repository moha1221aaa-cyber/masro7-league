export const ADMIN_EMAIL = "moha1221aaa@gmail.com"; /* نفسه في js/app.js و firestore.rules */
export const isAdminUser = user => !!user && String(user.email || "").toLowerCase() === ADMIN_EMAIL;
