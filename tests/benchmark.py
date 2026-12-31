import json, urllib.request
print("== HE: urls")
u = "https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=4&gsrsearch=Shubra%20Palace&prop=imageinfo&iiprop=url|size|mime&iiurlwidth=960"
r = json.load(urllib.request.urlopen(urllib.request.Request(u, headers={"user-agent": "MustatarTest/1.0 (mustatar.app@gmail.com)"})))
for p in r["query"]["pages"].values(): print(p["title"], p["imageinfo"][0]["thumburl"], p["imageinfo"][0]["url"])
