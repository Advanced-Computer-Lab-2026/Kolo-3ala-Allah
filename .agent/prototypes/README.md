# Chronos UI prototypes

Open `index.html` directly in a browser. The entire folder can be copied anywhere,
used offline, or hosted by any static web server without building it.

The six screens are `index.html` (access portal), `timetable.html`, `roster.html`,
`swaps.html`, `history.html` and `catalogue.html`. The glass docks and utility links
navigate between them with relative URLs. The sign-in form opens the sample
timetable; it does not authenticate anyone.

These are plain HTML and CSS visual examples. Controls illustrate their design;
JavaScript filters, account operations and payment operations are absent.
No credentials are sent or stored. No backend is required.

`styles.css` contains the standalone layout utilities and shared style tokens.
Each screen has local font CSS; `assets/` contains its fonts and images.
`DESIGN.md` and `references/` retain the supplied design specification and screenshots.
Consult these files while developing the React client. Prototype sample data and
rule labels are illustrative; the course workbook remains the requirement source.
