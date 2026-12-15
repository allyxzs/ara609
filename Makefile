.PHONY: build test demo grafico serve assets check clean

build:
	./bin/ara609 --version

test:
	node --test tests/*.test.ts

demo:
	./bin/ara609 demo

grafico:
	./bin/ara609 grafico > assets/grafico.svg

serve:
	./bin/ara609 serve

assets:
	python3 tools/make_assets.py

check: test
	./bin/ara609 grafico > /tmp/ara609-grafico-check.svg
	diff assets/grafico.svg /tmp/ara609-grafico-check.svg
	./bin/ara609 demo > /dev/null

clean:
	rm -rf node_modules dist
