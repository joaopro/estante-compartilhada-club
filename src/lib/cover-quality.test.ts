import { describe, expect, it } from "vitest";
import { hiResCover } from "./cover-quality";
describe("hiResCover", () => {
  it("upgrades Open Library medium to large", () => {
    expect(hiResCover("https://covers.openlibrary.org/b/id/123-M.jpg")).toBe("https://covers.openlibrary.org/b/id/123-L.jpg");
  });
  it("upgrades Google Books zoom and removes curl", () => {
    expect(hiResCover("http://books.google.com/books/content?id=x&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api"))
      .toBe("https://books.google.com/books/content?id=x&printsec=frontcover&img=1&zoom=2&source=gbs_api");
  });
});
