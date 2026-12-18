# Quotes decide who reads a character: you or bash
Bash reads your line before any command does. Single quotes make it hand the text over untouched. Double quotes let it expand `$variables` first. No quotes and it also eats backslashes and splits on spaces.

## In plain words
Think of bash as a secretary who opens your mail before passing it on. Write `printf shop:$REACHED` and the secretary sees `$REACHED`, looks for a variable with that name, finds none, and passes on `shop:`. Write `printf shop:\n` and the secretary removes the backslash as "an escape I handled", passing on `shop:n`. Put the whole thing in single quotes and the secretary passes the envelope sealed: printf gets `shop: REACHED\n` exactly as you typed it and interprets the `\n` itself.

Three rules cover almost everything you type in the exam:
- Single quotes `'…'`: nothing inside is touched. Use for awk programs, jsonpath expressions, printf formats.
- Double quotes `"…"`: `$var` and `$(cmd)` are expanded, everything else kept. Use when you want a variable inside text, like `"http://$(cat ip.txt):30080"`.
- No quotes: spaces split the text into separate words, `$` expands, `\` disappears, `{}` and `;` mean things to bash. Avoid for anything that contains those characters.

## See it on your cluster
```bash
printf shop:$REACHED\n            # prints shop:n   (variable empty, backslash eaten)
printf 'shop: REACHED\n'          # prints shop: REACHED and a newline
awk {print $2}                    # bash eats the braces and $2; awk gets nonsense
awk '{print $2}'                  # awk gets its program intact
echo "--- $(kubectl config current-context)"   # double quotes: substitution runs
```
Run each one. The failures are cheap here and expensive on exam day.

## Where it bites
Every one of your shell slips so far is this rule: `export do= '…'` with a space, `awk {print $6}` without quotes, `printf shop:$REACHED\n`. The habit that fixes them is mechanical: type the opening quote before the content, type the closing quote, then move the cursor back inside and fill it in. If a prompt changes to `>` after Enter, you have an unclosed quote; press Ctrl-C and start the line again.
