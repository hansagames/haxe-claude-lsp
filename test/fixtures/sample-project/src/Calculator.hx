/**
	Fixture class with stable, known members — used to assert hover, definition,
	completion and document-symbol results deterministically.
**/
class Calculator {
	public var label:String;

	public function new(label:String = "calc") {
		this.label = label;
	}

	/** Returns the sum of two integers. **/
	public function add(a:Int, b:Int):Int {
		return a + b;
	}

	/** Returns the product of two integers. **/
	public function multiply(a:Int, b:Int):Int {
		return a * b;
	}
}
