export default async function api(path, method = 'GET', body) {
  const response = await fetch('/api/' + path, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-Shift': '1' },
    body: JSON.stringify(body),
  })
  if (response.status === 401 && path !== 'login') location.replace('/login')
  const result = await response.json()
  if (!response.ok) throw Error(result.error)
  return result
}
