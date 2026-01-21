function createDrawingState() {
    const operations = [];
    let nextId = 1;
    let pointer = -1;
    
    function addOperation(operation) {
        if(pointer < operations.length - 1) {
            operations.splice(pointer + 1);
        }
        const withId = {
            ...operation,
            id: nextId++,
        };
        operations.push(withId);
        pointer = operations.length - 1;
        return withId;
    }
    
    function undo() {
        if(pointer < 0) {
            return null;
        }
        
        // find the strokeId of the last operation
        const lastOp = operations[pointer];
        const strokeToRemove = lastOp.strokeId;
        
        // find all operations with this strokeId
        let lastStrokeIndex = pointer;
        while(lastStrokeIndex >= 0 && operations[lastStrokeIndex].strokeId === strokeToRemove) {
            lastStrokeIndex--;
        }
        
        // move pointer to before this stroke
        pointer = lastStrokeIndex;
        return true;
    }
    
    function redo() {
        if(pointer >= operations.length - 1) {
            return null;
        }
        
        // find the strokeId of the next operation
        const nextOp = operations[pointer + 1];
        const strokeToAdd = nextOp.strokeId;
        
        // move pointer to the last operation of this stroke
        let nextStrokeIndex = pointer + 1;
        while(nextStrokeIndex < operations.length && operations[nextStrokeIndex].strokeId === strokeToAdd) {
            nextStrokeIndex++;
        }
        
        // move pointer to the last operation of this stroke
        pointer = nextStrokeIndex - 1;
        return true;   
    }
    
    function getOperations() {
        if(pointer < 0) {
            return [];
        }
        return operations.slice(0, pointer + 1);
    }
    
    return {
        addOperation,
        undo,
        redo,
        getOperations,
    };
}
module.exports = createDrawingState;