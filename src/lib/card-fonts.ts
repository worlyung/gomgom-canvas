// Unmodified Google Fonts outlines, lossless WOFF2. OFL.txt accompanies each face.
const catalog = [
  ["나눔고딕", "Nanum Gothic"],
  ["나눔명조", "Nanum Myeongjo"],
  ["송명", "Song Myung"],
  ["검은고딕", "Black Han Sans"],
  ["주아", "Jua"],
  ["해바라기", "Sunflower"],
  ["고운돋움", "Gowun Dodum"],
  ["고운바탕", "Gowun Batang"],
  ["구기", "Gugi"],
  ["개구", "Gaegu"],
  ["나눔손글씨 펜", "Nanum Pen Script"],
  ["나눔손글씨 붓", "Nanum Brush Script"],
  ["동해 독도", "East Sea Dokdo"],
  ["감자꽃", "Gamja Flower"],
  ["기랑해랑", "Kirang Haerang"],
  ["푸어스토리", "Poor Story"],
  ["스타일리시", "Stylish"],
];
export const sharedFonts = catalog.map(([name, english]) => {
  const base = english.replaceAll(" ", "");
  return {
    name,
    english,
    family: "터담 " + name,
    file:
      "/fonts/cards/" +
      base.toLowerCase() +
      "/" +
      base +
      "-" +
      (base === "Sunflower" ? "Medium" : "Regular") +
      ".woff2",
  };
});
export const sans = "터담 프리텐다드";
for (const [weight, label] of [
  ["Regular", ""],
  ["Medium", " 미디엄"],
  ["SemiBold", " 세미볼드"],
  ["Bold", " 볼드"],
]) {
  sharedFonts.push({
    name: "프리텐다드" + label,
    english: "Pretendard" + (label ? " " + weight : ""),
    family: sans + label,
    file: "/krmap/vendor/fonts/Pretendard-" + weight + ".subset.woff2",
  });
}
export const sharedFace = (family?: string) =>
  sharedFonts.find((f) => f.family === family);
export const bodyFace = sharedFonts[0].family;
