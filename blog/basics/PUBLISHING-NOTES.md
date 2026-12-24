# Eazytaxes basics articles: publishing notes

**This package replaces the one with 16 articles sent on December 24, 2026.** It has the same 16 pages plus 25 new ones. One old page changed: `foreign-earned-income-exclusion.md` now includes the 2027 limit.

41 articles in `articles/`, plus `link-map.json` for the blog engine.

## Before publishing
1. Serve these as full HTML, like the current blog articles.
2. Add all 41 addresses to sitemap.xml automatically.
3. Publish them as permanent pages under /basics/, outside the limit of 2 news articles a day. They link to each other, so publish them together.
4. Record an approval for each page, the same way as for news articles.

## Each file
- The block at the top holds the page title, search description, address, keywords, service link and related pages. Do not show it on the page.
- `title` goes in the title tag and H1. `description` goes in the meta description.
- `service_link` is a service name. Link it to the matching service page on the website.
- `reviewed_by` is empty. Show a reviewer name on the page only after a real person has reviewed it and the name is filled in.
- Show "Facts checked" with the `facts_checked` date.
- Keep all links to official sources as normal links.
- Add Article and BreadcrumbList structured data.

- `category` splits the basics index page into two groups: International tax (16) and US business, individual tax and assurance (25).

## Blog engine
- For each news draft, match the topic to `link_when_news_is_about` in `link-map.json`. Link to 1 or 2 basics articles and 1 service page.
- Use the keywords naturally. Do not repeat them to fill the page.
- Do not create or buy backlinks automatically.
- Every January, check all amounts and dates again.
