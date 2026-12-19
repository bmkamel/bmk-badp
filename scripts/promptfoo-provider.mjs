// promptfoo exec provider: echoes the rendered prompt for deterministic
// assertions (zero model/judge cost). Usage: promptfoo eval -c evals/promptfooconfig.json
process.stdout.write(process.argv[2] ?? '');
