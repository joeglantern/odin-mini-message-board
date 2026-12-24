import subprocess
FILES={}
def run(name,path,a,b):
    src=FILES.setdefault(path,open(path,encoding='utf-8').read())
    assert a in src,(name,a)
    open(path,'w',encoding='utf-8',newline='\n').write(src.replace(a,b,1))
    r=subprocess.run('node --env-file-if-exists=.env --test',shell=True,capture_output=True,text=True)
    open(path,'w',encoding='utf-8',newline='\n').write(src)
    print(name,'->','CAUGHT' if r.returncode else 'MISSED')
run("oldest first","db/queries.js","ORDER BY id DESC LIMIT $1","ORDER BY id LIMIT $1")
run("no urlencoded parser","app.js",'app.use(express.urlencoded({ extended: false, limit: "8kb" }));','')
run("no body limit","app.js",'limit: "8kb"','limit: "1mb"')
run("redirect 302","routes/indexRouter.js",'res.redirect(303, "/");','res.redirect("/");')
run("blank name accepted","messages.js",'if (!user) errors.user = "Write your name.";\n  else if','if (false) errors.user = "x";\n  else if')
run("no trim","messages.js",'.replace(/[\\u0000-\\u0008\\u000b-\\u001f\\u007f]/g, "").trim()','.replace(/[\\u0000-\\u0008\\u000b-\\u001f\\u007f]/g, "")')
run("length in UTF-16 units","messages.js","export const length = (text) => [...text].length;","export const length = (text) => text.length;")
run("typed text lost on error","routes/indexRouter.js","renderForm(res, { user, text, errors });","renderForm(res, { ...blank, errors });")
run("errors with 200","routes/indexRouter.js","res.status(400);\n","")
run("message printed raw","views/partials/slip.ejs",'<p class="text"><%= message.text %></p>','<p class="text"><%- message.text %></p>')
run("name printed raw on the board","views/partials/slip.ejs",'id="m<%= message.id %>"><%= message.user %></span>','id="m<%= message.id %>"><%- message.user %></span>')
run("textarea value raw","views/form.ejs",'><%= text %></textarea>','><%- text %></textarea>')
run("loose id","routes/indexRouter.js","/^[1-9]\\d{0,8}$/","/^\\d+$/")
run("no cap in the database","db/queries.js","""    await client.query(
      "DELETE FROM messages WHERE id <= (SELECT id FROM messages ORDER BY id DESC OFFSET $1 LIMIT 1)",
      [LIMITS.kept],
    );
""","")
run("cap only hidden, rows kept","db/queries.js","OFFSET $1 LIMIT 1)\",\n      [LIMITS.kept]","OFFSET $1 LIMIT 1)\",\n      [1e9]")
run("string-built insert","db/queries.js","VALUES ($1, $2) RETURNING ${COLUMNS}`, [user, text]","VALUES ('${user}', '${text}') RETURNING ${COLUMNS}`")
run("seed twice","db/schema.js","WHERE NOT EXISTS (SELECT 1 FROM messages);",";")
run("populate exits 0 without url","db/populatedb.js","process.exit(2);","process.exit(0);")
run("db error text shown","app.js",'res.status(status).type("text/plain").send(text);','res.status(status).type("text/plain").send(status === 500 ? String(err.message) : text);')
run("UTC dates","messages.js",'timeZone: "Africa/Nairobi",','timeZone: "UTC",')
run("12-hour clock","messages.js",'hourCycle: "h23",','hourCycle: "h12",')
run("open link on opened message","views/message.ejs","{ message, open: false }","{ message, open: true }")
run("control chars kept","messages.js",'.replace(/[\\u0000-\\u0008\\u000b-\\u001f\\u007f]/g, "")','')
run("CSP dropped","app.js",'"Content-Security-Policy"','"X-CSP-Off"')
