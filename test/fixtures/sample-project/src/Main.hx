// Fixture entry point. Contains ONE deliberate type error (see below) so that
// `haxe_diagnostics` has a stable, known result to assert against.
//
// Stable positions referenced by tests (0-indexed line / character, LSP-style):
//   - `add` call site is on the line marked "HOVER-ADD"     -> hover shows (a:Int, b:Int):Int
//   - the deliberate error is on the line marked "ERROR"     -> "String should be Int"
class Main {
	static function main() {
		var calc = new Calculator();

		// HOVER-ADD: hovering the `add` identifier resolves to Calculator.add
		var sum:Int = calc.add(1, 2);

		// ERROR: assigning a String to an Int must fail type checking.
		var bad:Int = "not an int";

		trace(sum);
		trace(bad);
	}
}
