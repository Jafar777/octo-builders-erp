// CEO request #62: the office inbox, office requests and Requests pages are no longer
// on for every role regardless; every role with its own page list keeps them, so nobody
// loses a page when this goes live. Run with mongosh --file on the octabuilders DB.
const PAGES = ["officeInbox", "officeRequests", "orders"];
db.roles.find({ "pages.0": { $exists: true } }).forEach((r) => {
  const add = PAGES.filter((p) => !r.pages.includes(p));
  if (add.length) {
    db.roles.updateOne({ _id: r._id }, { $set: { pages: [...r.pages, ...add] } });
    print(r.key, "+", add.join(","));
  }
});
