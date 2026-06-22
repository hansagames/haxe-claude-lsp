import lime.app.Application;

// Lime entry point with ONE deliberate type error (the `bad` assignment) so the
// project.xml -> lime display -> diagnostics path has a stable, known result:
//   src/Main.hx : String should be Int
class Main extends Application {
	public function new() {
		super();

		var bad:Int = "not an int"; // deliberate: String should be Int
		trace(bad);
	}
}
