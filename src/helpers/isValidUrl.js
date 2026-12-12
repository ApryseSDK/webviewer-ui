export const isValidUrlRegex = /^(?:http(s)?:\/\/)?[\w-]+(?:\.[\w-]+)+(?::\d+)?(?:[/?#][^\s]*)?$/;

export default function isValidUrl(value) {
  return isValidUrlRegex.test(value);
}
