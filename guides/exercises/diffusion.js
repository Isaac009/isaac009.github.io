// Each worked model corresponds to one teaching section, in reading order.
(() => {
  'use strict';
  const { add } = globalThis.FieldExercises;
  const exact = (i, value) => [i,value,value];
  const max = (i, value) => [i,null,value];
  const min = (i, value) => [i,value,null];
  const all = [0,1];
  const three = [0,1,2];
  // Keep the correct answer next to its explanation when authoring.
  function task(start, active, goals, instruction, hint, question, correct, why, ...others) {
    const answer = (question.length + hint.length) % 3;
    others.splice(answer,0,correct);
    return {start, active, goals, task:instruction, hint, question, choices:others, answer, why};
  }

  add({
    id:'dp-index-idea', title:'Choose a side of the block',
    intro:'At the narrowest point, the fingertip can pass 12 cm left or right of center. A policy averages the two routes according to their share of the demonstrations.',
    controls:[['Right-hand demonstrations',0,100,5,'%'],['Block half-width',2,10,1,'cm']],
    metrics:[['Mean position','cm',1],['Clearance','cm',1]],
    compute:([p,w]) => { const x = 12*(2*p/100-1); return [x,Math.abs(x)-w]; },
    model:'The mean is −12 × the left fraction plus 12 × the right fraction. Clearance is the distance from center minus the half-width. Negative clearance puts a point fingertip inside the block at this cross-section.',
    levels:[
      task([20,4],[0],[exact(0,0)],'Balance the demonstrations so the mean passes through the center.','Give each side equal weight.','Where does the mean route go?',
        'Through the block','The two signed positions cancel even though each demonstration goes around the block.','To the left edge','Along a randomly sampled route'),
      task([50,5],[0],[min(0,1),exact(1,1)],'Pass on the right with exactly 1 cm of clearance.','The mean must sit 1 cm beyond the right edge.','Why is the average different from a sampled route?',
        'It blends both positions','Sampling a whole example preserves its side. A weighted mean can fall between the two examples.','It always follows the most frequent route','It ignores the route frequencies'),
      task([65,8],all,[[0,-9,-1],min(1,2)],'Pass left with at least 2 cm clearance. Keep the mean within 9 cm of center.','Shift weight left and compare the half-width with the absolute position.','Does passing this check establish that the full path is clear?',
        'Only this cross-section has been checked','A whole path needs checks at other positions too. A point model also omits fingertip size.','Yes, all averages are safe','Yes, clearance is constant along the path')
    ]
  });

  add({
    id:'dp-index-training', title:'Recover the noise in one command',
    intro:'A clean coordinate is 0.6. Its noisy version combines 0.8 times that coordinate with 0.6 times a known noise sample. Fit the model’s noise estimate.',
    controls:[['Estimated noise',-1,1,.05,''],['Added noise',-1,1,.05,'']],
    metrics:[['Squared error','',4],['Noisy coordinate','',3],['Recovered coordinate','',3]],
    compute:([p,e]) => [(p-e)**2,.48+.6*e,(.48+.6*e-.6*p)/.8],
    model:'For this one noise level the signal and noise coefficients are 0.8 and 0.6. Subtract 0.6 times the estimate from the noisy coordinate, then divide by 0.8. This reconstructs one clean estimate, separate from the full sampling schedule.',
    levels:[
      task([0,.5],[0],[exact(0,0)],'Match the recorded noise sample to drive squared error to zero.','The training target is the noise that was added.','Why is the noise target known?',
        'The training code sampled it','The code constructed the noisy example and retained its random draw.','A camera measured it','The demonstrator supplied an error label'),
      task([.25,-.5],[0],[exact(2,.75)],'Recover 0.75 from the example with negative noise.','Subtracting a more negative estimate increases the reconstruction.','Why is 0.75 above the original 0.6?',
        'The estimate removed too much negative noise','Subtracting an excessively negative estimate pushes the reconstruction upward.','The original command changed','A negative target always raises the clean coordinate'),
      task([0,0],all,[exact(1,.12),exact(0,.01),exact(2,.525)],'Create a noisy value of 0.12 and a squared error of 0.01. Recover 0.525.','Find the added noise first. Two estimates give the same loss, but only one lowers the reconstruction.','What information does squaring discard?',
        'The sign of the prediction error','Equal overestimates and underestimates have the same squared loss and opposite effects on reconstruction.','The magnitude of the error','The original noise coefficient')
    ]
  });

  add({
    id:'dp-index-demo', title:'Refine a draft without moving',
    intro:'A draft starts 64 grid units from a chosen route. In this simplified sampler, each update removes a fixed fraction of the remaining error.',
    controls:[['Refinement steps',0,12,1,''],['Error removed per step',10,90,10,'%'],['Cost per update',1,10,1,'ms']],
    metrics:[['Remaining error','units',3],['Planning time','ms',0]],
    compute:([n,r,t]) => [64*(1-r/100)**n,n*t],
    model:'Error after n updates is 64 × (1 − fraction removed)ⁿ. Planning time counts serial updates only. Actual learned denoisers can make uneven or nonmonotone progress.',
    levels:[
      task([1,50,5],[0],[exact(0,8)],'Halve the error repeatedly until 8 units remain.','Each update acts on the previous result.','How many physical moves occurred during refinement?',
        'Zero','Updating a draft only changes the planned commands. Execution comes later.','One per update','Eight'),
      task([2,20,5],all,[max(0,1),max(1,20)],'Get within 1 unit in at most 20 ms.','Increase the fraction removed when the step budget is small.','What happens if you double the number of identical serial steps?',
        'Planning time doubles','The toy model charges the same time per update while error shrinks multiplicatively.','The remaining error doubles','The robot travels twice as far'),
      task([2,20,8],three,[max(0,.1),exact(1,18)],'Reach at most 0.1 units of error in exactly 18 ms.','Find factors of 18 for steps and cost, then tune the removal fraction.','Which assumption would you test on a real sampler?',
        'Whether every update removes a fixed fraction','A learned model can refine parts of a trajectory at different rates. Timing and quality need separate measurements.','Whether 18 is even','Whether the block moves during each arithmetic operation')
    ]
  });

  add({
    id:'dp-index-acting', title:'React to a mid-push slip',
    intro:'A slip occurs just after the robot observes the table. It finishes the current action chunk and then computes a replacement plan.',
    controls:[['Commands in the chunk',1,12,1,''],['Command period',20,100,10,'ms'],['Replanning time',10,100,10,'ms']],
    metrics:[['Response delay','ms',0],['Plans per 24 commands','',0]],
    compute:([h,t,c]) => [h*t+c,Math.ceil(24/h)],
    model:'Delay = chunk length × command period + planning time. The number of plans for 24 commands rounds up to include a partial last chunk. Sensing is instantaneous here and planning does not overlap execution.',
    levels:[
      task([8,50,40],[0],[exact(0,240)],'Choose a chunk that responds to the slip in 240 ms.','Remove the planning delay before dividing by the command period.','Why does a shorter chunk help here?',
        'The next observation arrives sooner','The next plan can use the new block position as soon as this chunk ends.','The network gets larger','The camera changes the previous command'),
      task([8,60,40],all,[max(0,200),max(1,6)],'Respond in at most 200 ms using at most six plans per 24 commands.','Shortening the command period can reduce delay without adding plans.','Why constrain the plan count?',
        'Replanning consumes computation','Looking more often creates more opportunities to correct drift and more planning work.','Fewer plans always improve tracking','The number of observations must equal the number of commands'),
      task([4,80,100],three,[exact(0,220),exact(1,3)],'Schedule exactly three plans for 24 commands and a 220 ms response.','Try eight commands per chunk, then split the delay between execution and planning.','When would this delay calculation overestimate the wait?',
        'If some planning overlaps execution','Adding both durations assumes serial work. Overlap can shorten the elapsed time when fresh information is available.','If the sensor adds delay','If the processor pauses')
    ]
  });

  add({
    id:'dp-index-findings', title:'Read a relative improvement',
    intro:'Use hypothetical success rates to distinguish percentage points from relative gain. Compare the result with the kind of improvement reported in the guide.',
    controls:[['New success rate',0,100,1,'%'],['Baseline success rate',10,90,1,'%']],
    metrics:[['Relative gain','%',1],['Absolute change','points',0]],
    compute:([n,b]) => [Math.round((n-b)*1000/b)/10,n-b],
    model:'Subtract the baseline from the new percentage for the point change. Divide that difference by the baseline and multiply by 100 for relative gain, rounded here to one decimal place. A single example cannot reproduce a multi-task average.',
    levels:[
      task([60,50],[0],[exact(1,20)],'Improve the 50% baseline by 20 percentage points.','Add 20 to the rate shown for the baseline.','What is the relative improvement?',
        '40%','The change of 20 points is 40% of the initial 50.','20%','70%'),
      task([50,40],all,[exact(0,50),exact(1,15)],'Produce a 50% relative gain worth exactly 15 percentage points.','Fifteen points must be half the baseline.','Can the same relative gain represent different point changes?',
        'Yes, it depends on the baseline','A 50% gain from 20% adds 10 points. From 40% it adds 20 points.','No, percentages and points are interchangeable','Only for negative rates'),
      task([75,50],all,[exact(0,46.9),max(1,25)],'Find a relative gain that rounds to 46.9% with an absolute increase of at most 25 points.','Try an increase of 15 points and a baseline in the low thirties.','Does one matching pair reconstruct the paper’s reported average?',
        'No, the report averages comparisons across tasks','Several different sets of task results can have the same average relative gain.','Yes, it recovers every task score','Yes, a rounded percentage uniquely fixes both rates')
    ]
  });


  add({
    id:'dp-foundations-coordinates', title:'Read a destination on the image grid',
    intro:'The fingertip starts at (78, 52). Enter the next destination. Image x increases to the right and y increases downward.',
    controls:[['Destination x',68,88,1,''],['Destination y',42,62,1,'']],
    metrics:[['Horizontal change','',0],['Vertical change','',0],['Straight-line distance','',2]],
    compute:([x,y]) => [x-78,y-52,Math.hypot(x-78,y-52)],
    model:'Subtract each start coordinate from its destination. The length of that displacement is the square root of the sum of its two squared components.',
    levels:[
      task([78,52],[0],[exact(0,2)],'Move two grid squares to the right.','Add the desired horizontal change to the starting x-coordinate.','Which x value belongs in the destination command?',
        '80','The command stores where to go. Adding the displacement of 2 to 78 gives 80.','2','52'),
      task([78,52],all,[exact(0,2),exact(1,-1)],'Recreate the lesson’s two-square move right and one-square move up.','Up means a smaller y in an image.','Why is the vertical change negative?',
        'The image origin is at the top','Moving up reduces y in these image coordinates.','The distance is negative','The camera measures speed'),
      task([79,52],all,[exact(2,5),max(0,-1),min(1,1)],'Move exactly five squares in a straight line, ending left and below the start.','Use the two short sides of a 3–4–5 triangle.','Is there more than one integer solution?',
        'Yes, exchange the component magnitudes','Both (−3, 4) and (−4, 3) have length 5 and point left and down.','No, a length fixes both components','No, changing an axis always changes the length')
    ]
  });

  add({
    id:'dp-foundations-policy', title:'Pair observations with commands',
    intro:'A recording holds one image and one issued command per tick. Build training examples from consecutive images and the commands beginning at the last observed tick.',
    controls:[['Recording length',10,60,1,'ticks'],['Images per example',1,6,1,''],['Commands per example',1,16,1,'']],
    metrics:[['Complete examples','',0],['Ticks per window','',0],['First command index','',0]],
    compute:([n,o,h]) => [Math.max(0,n-o-h+2),o+h-1,o-1],
    model:'The last observed tick also holds the first label. Each window spans images + commands − 1 ticks. Slide it by one tick without padding. Tick indices begin at zero.',
    levels:[
      task([16,1,1],[0],[exact(0,24)],'Collect 24 distinct one-image, one-command training pairs.','A single tick contains both an observation and a label.','Which part of a demonstration is the action label?',
        'The issued command','The recorded image is context for predicting the demonstrator’s choice.','The camera frame','The length of the video'),
      task([16,1,4],all,[exact(2,1),exact(0,12)],'Start the first command at index 1 and extract 12 complete windows of four commands.','The first label shares a tick with the last input image.','What do the two consecutive images provide?',
        'Evidence about recent motion','Changes across the two images can reveal direction that one image may hide.','An extra future label','The result of a future action'),
      task([10,1,1],three,[exact(1,18),exact(0,15),exact(2,2)],'Make 15 complete examples spanning 18 ticks each. Place the first command at index 2.','Use three images, count the shared tick once and slide by one.','Why split recordings before making overlapping windows?',
        'Neighboring windows can leak nearly identical frames across splits','Splitting whole recordings makes it harder for near-duplicates from one run to inflate validation scores.','It doubles the number of camera views','It removes the need for any labels')
    ]
  });

  add({
    id:'dp-foundations-behavior-cloning', title:'Fit a two-coordinate command',
    intro:'The expert asks for (80, 51). Change a direct policy’s prediction and compare the two signed errors with their mean squared error.',
    controls:[['Predicted x',74,86,1,''],['Predicted y',45,57,1,'']],
    metrics:[['Mean squared error','',2],['Signed x error','',0],['Signed y error','',0]],
    compute:([x,y]) => [((x-80)**2+(y-51)**2)/2,x-80,y-51],
    model:'Prediction minus the expert target gives a signed error. Average the squares of both coordinate errors so a positive and a negative miss cannot cancel.',
    levels:[
      task([79,51],[0],[exact(0,0)],'Repair the one-square shortfall in the lesson.','Move x toward the expert value of 80.','What was the starting loss?',
        '0.5','One error was −1 and the other was zero. Their squared sum is divided by two.','−1','1'),
      task([80,51],all,[exact(1,-2),exact(2,2)],'Miss two squares to the left and two below the expert.','Both error magnitudes should be two, with opposite signs.','Why is the mean squared error still positive?',
        'Squaring makes both contributions positive','The signed errors sum to zero, but each contributes four before averaging.','Only x is counted','The model measures distance from the origin'),
      task([80,51],all,[exact(0,12.5),min(1,1),max(2,-1)],'Find an error of 12.5 averaged over both axes. Overshoot x and undershoot y.','The two squares must add to 25 and both must be nonzero.','Can you infer the exact predicted pair from the loss alone?',
        'No, several pairs share the same squared length','Signs and the way the total error is split between axes both matter for correcting a prediction.','Yes, because the target is fixed','Yes, the loss records both signs')
    ]
  });

  add({
    id:'dp-foundations-training', title:'Set the noise level',
    intro:'A normalized action of 0.6 is mixed with one fixed sample of noise. Change the retained signal power and watch the two contributions combine.',
    controls:[['Signal power',0,100,1,'%'],['Noise sample',-2,2,.1,'']],
    metrics:[['Signal contribution','',3],['Noise contribution','',3],['Noisy action','',3]],
    compute:([p,e]) => { const s=.6*Math.sqrt(p/100), n=e*Math.sqrt(1-p/100); return [s,n,s+n]; },
    model:'For cumulative signal power a, the noisy action is √a × 0.6 + √(1 − a) × the noise sample. Fixing a draw isolates the effect of the schedule. The endpoints show the mathematical limits.',
    levels:[
      task([36,1],[0],[exact(0,.6)],'Retain the entire clean signal.','Signal amplitude uses the square root of the power fraction.','What happens to the noise contribution?',
        'It vanishes','At full signal power, the coefficient on noise is zero.','It becomes the entire action','It doubles'),
      task([100,1],all,[exact(0,.48),exact(1,-.3)],'Produce a signal term of 0.48 and a noise term of −0.30.','A signal amplitude of 0.8 needs 64% power. Adjust the signed sample next.','What is the noisy input?',
        '0.18','The signed terms add. A negative sample can pull the coordinate toward zero.','0.78','−0.8'),
      task([100,.5],all,[exact(2,0),min(0,.1),max(1,-.1)],'Cancel a nonzero signal with nonzero noise so the noisy action is exactly zero.','At 50% power both coefficients are equal.','Does a noisy input of zero prove that the clean action was zero?',
        'No, opposing terms can cancel','Recovering the underlying signal requires information about the noise and context.','Yes, noise can only increase a value','Yes, the network reads the clean label at inference')
    ]
  });

  add({
    id:'dp-foundations-acting', title:'Revise an entire action table',
    intro:'A draft stores two coordinates per destination. Each denoising call returns one prediction for every entry in the table.',
    controls:[['Destinations',2,32,1,''],['Denoising calls',1,20,1,'']],
    metrics:[['Entries per draft','',0],['Scalar predictions','',0]],
    compute:([h,k]) => [2*h,2*h*k],
    model:'The table has shape destinations × 2. Counting entries across calls gives a volume of outputs, not a count of network calls or a direct measurement of computing time.',
    levels:[
      task([8,1],[0],[exact(0,32)],'Make the guide’s 32-entry draft.','Each destination uses x and y.','How many destinations are in this plan?',
        '16','There are two scalar entries per destination.','32','64'),
      task([8,2],all,[exact(0,32),exact(1,320)],'Preserve the 32-entry table while producing 320 scalar predictions over the full refinement.','Divide the total by the entries returned per call.','How many network calls produced that total?',
        '10','One call predicts all 32 entries at once.','320','16'),
      task([8,2],all,[exact(1,384),[0,40,50]],'Use exactly 384 scalar predictions with 40 to 50 entries in each draft.','Look for an even divisor of 384 between 40 and 50.','Does equal output volume guarantee equal latency?',
        'No, call overhead and parallel work matter','More calls can add overhead even when the number of output scalars is unchanged.','Yes, all hardware scales linearly','Yes, every scalar is a separate call')
    ]
  });

  add({
    id:'dp-foundations-noise-walkthrough', title:'Keep track of dot 9',
    intro:'Dot 9 begins at (365, 269) in the recorded example and (219, 377) in the fresh draw. Move the second dot to compare positions at a single slot.',
    controls:[['Draft x',180,420,1,'px'],['Draft y',200,400,1,'px']],
    metrics:[['Gap to recording','px',2],['Draft minus recorded x','px',0],['Draft minus recorded y','px',0]],
    compute:([x,y]) => [Math.hypot(x-365,y-269),x-365,y-269],
    model:'Euclidean gap compares the same numbered destination across two plans. Moving this dot by hand is a geometry exercise. A learned sampler updates all slots together and can generate a different valid path.',
    levels:[
      task([219,377],[0],[exact(1,0)],'Align the two x-coordinates while leaving the draft y unchanged.','Read the recorded x-coordinate from the first pair.','Why is there still a gap?',
        'The vertical coordinates differ','Matching x removes the horizontal gap. The draft is still 108 pixels lower.','The dots have different slot numbers','A horizontal match means both coordinates match'),
      task([219,377],all,[exact(0,0)],'Place the draft dot exactly on its recorded counterpart.','Copy both recorded coordinates in x, y order.','Does this match establish that the whole plan is identical?',
        'No, the other fifteen slots can differ','The measurement compares one destination. Other slots and their order still matter.','Yes, dot 9 determines the whole path','Yes, all paths through a point are identical'),
      task([219,377],all,[exact(0,50),min(1,1),max(2,-1)],'Place the draft 50 pixels from the recorded dot, above it and to the right.','Scale a 3–4–5 triangle by ten. Remember the image y direction.','Must a useful sampler drive this gap to zero?',
        'No, a different path may also work','The planning side starts from fresh noise. The demonstration is one possible solution.','Yes, the stored path is the only valid push','Yes, random noise forces exact replay')
    ]
  });

  add({
    id:'dp-foundations-execution-overlay', title:'Separate command and fingertip motion',
    intro:'Two fingertips begin at the same point. Their controllers follow a fraction of the remaining gap to two different fixed targets on each tick.',
    controls:[['Command gap',0,10,.1,'units'],['Response per tick',10,100,5,'%'],['Ticks',1,10,1,'']],
    metrics:[['Fingertip gap','units',3],['Remaining lag','units',3]],
    compute:([d,r,n]) => { const lag = d*(1-r/100)**n; return [d-lag,lag]; },
    model:'After n ticks, lag = command gap × (1 − response fraction)ⁿ. The fingertip gap is the command gap minus that lag. This first-order teaching model omits the simulator’s contacts, inertia and changing commands.',
    levels:[
      task([0,30,1],[0],[exact(0,.93)],'Make the fingertips separate by 0.93 units after one tick.','One tick transfers 30% of the command difference.','Why is this close to, but different from, the recorded 0.92?',
        'This is a simplified controller','The recording comes from a simulator. A constant 30% response is a teaching assumption.','The recording uses exactly this formula','The recorded gap is the command itself'),
      task([3,30,1],all,[exact(0,2),exact(1,2)],'Split a command difference evenly into 2 units of movement and 2 units of lag.','The gap and lag sum to the total command difference.','Which quantity represents motion you would actually observe?',
        'The fingertip gap','A destination can change immediately while the tracked fingertip moves gradually.','The requested gap','The controller’s update count'),
      task([3,20,1],three,[exact(0,3.5),exact(1,.5)],'Find a response and tick count that transfer 3.5 units and leave 0.5 units of lag.','Try halving the remaining lag on each tick.','Why does each tick move less than the previous one?',
        'The remaining error is smaller','A constant fraction of a shrinking gap gives progressively smaller corrections.','The response fraction decreases automatically','The command gap shrinks every tick')
    ]
  });

  add({
    id:'dp-foundations-horizons', title:'Count the commands left after a slip',
    intro:'The plan always contains 16 slots. A slip happens just after a move in the first execution chunk. Count how long the controller continues before looking again.',
    controls:[['Executed per plan',4,12,1,'moves'],['Slip after move',1,4,1,''],['Control rate',5,25,5,'Hz']],
    metrics:[['Stale moves','',0],['Wait for observation','ms',1],['Plans for 24 moves','',0]],
    compute:([h,s,f]) => [h-s,1000*(h-s)/f,Math.ceil(24/h)],
    model:'The next observation occurs after the last move of the chunk, so stale moves = chunk length − slip index. Divide by the control rate for the wait in seconds. This excludes planning latency.',
    levels:[
      task([8,2,10],[0],[exact(0,2)],'After a slip on move two, allow exactly two more moves before the next look.','Count forward from move two to the end of the chunk.','Which horizon did you change?',
        'Execution horizon','The network still drafts 16 slots. The controller decides how much to follow.','Prediction horizon','Camera history length'),
      task([8,1,10],all,[exact(0,3),exact(2,4)],'Use four plans over 24 moves with three stale moves after the slip.','Try a six-move chunk and vary the slip timing.','Which slip in a chunk creates the shortest wait?',
        'A slip at the end','An observation is due immediately after the last move.','A slip after the first move','All slip times give equal waits'),
      task([4,2,10],three,[exact(1,200),exact(2,3),min(0,4)],'Schedule three plans over 24 moves. Wait 200 ms after the slip with at least four stale moves.','At 20 Hz, four moves take 200 ms.','Does doubling the control rate halve the number of stale moves?',
        'No, it halves the duration of each move','The move count depends on the chunk boundary and slip position. The clock converts it to time.','Yes, the chunk shrinks automatically','Yes, the policy sees twice as many frames per chunk')
    ]
  });

  add({
    id: "dp-behavior-cloning-frozen-features", title: "Take a policy-weight update",
    intro: "The driving example uses feature 0.50, weight 0.20, and expert steering +0.30. Change one gradient-descent update and inspect when it helps or overshoots.",
    controls: [["Learning rate", 0, 5, 0.5, ""], ["Current policy weight", -0.5, 1, 0.05, ""], ["Frozen feature value", 0.1, 1, 0.1, ""]],
    metrics: [["Prediction after the update", "", 3], ["Squared error after the update", "", 4], ["Absolute error multiplier", "×", 2]],
    compute: ([rate, weight, feature]) => {
      const updated = weight - rate * 2 * feature * (feature * weight - 0.3);
      const prediction = feature * updated;
      return [prediction, (prediction - 0.3) ** 2, Math.abs(1 - 2 * rate * feature ** 2)];
    },
    model: "Prediction is feature × weight and the target is 0.30. The weight gradient is 2 × feature × (prediction − target). A step subtracts learning rate times that gradient. For this scalar quadratic, the prediction error is multiplied by 1 − 2 × learning rate × feature². The feature remains fixed during each update. This exact one-example calculation does not establish convergence for a full neural policy.",
    levels: [
      {task: "Reproduce the lesson’s first update. Make the new prediction 0.200 within 0.001 and the new squared error 0.010 within 0.0001.", start: [0, 0.2, 0.5], active: [0], goals: [[0, 0.199, 0.201], [1, 0.0099, 0.0101]], hint: "The initial gradient is −0.20. A positive learning rate increases the weight, moving its prediction toward +0.30.", question: "Which parameter changes during this update?", choices: ["The expert’s recorded command.", "The policy weight.", "The frozen image feature."], answer: 1, why: "The demonstration supplies a fixed target and the encoder supplies a fixed feature. Gradient descent changes the policy weight to reduce their prediction error."},
      {task: "Choose an update that removes the error in one step. Reach squared error at most 0.00001 and an absolute error multiplier of zero.", start: [1, 0.2, 0.5], active: [0, 1], goals: [[1, 0, 0.00001], [2, 0, 0]], hint: "The error multiplier depends on feature² and the learning rate. Set its signed value to zero before inspecting different starting weights.", question: "Does solving this one example guarantee the same policy works on a different image?", choices: ["No, a different feature or target can require a different fit.", "Yes, zero loss on one image proves generalization.", "Yes, the learning rate is the expert action."], answer: 0, why: "This update solves one scalar training example. Performance on other observations depends on what the representation retains and what examples the head learned from."},
      {task: "Expose an unstable step. Make the updated prediction at most −0.30, the new squared error at least 0.36, and the error multiplier at least 2.", start: [1, 0.2, 0.5], active: [0, 1, 2], goals: [[0, null, -0.3], [1, 0.36, null], [2, 2, null]], hint: "Increasing the feature magnitude changes the curvature of the loss. A learning rate that worked for feature 0.5 can overshoot badly for feature 1.", question: "Why can a larger learning rate make this loss worse?", choices: ["The expert target changes sign automatically.", "A frozen encoder prevents all learning.", "The step can cross the optimum and amplify the original error."], answer: 2, why: "When the magnitude of the error multiplier exceeds one, repeated steps on this quadratic grow the error. Freezing the representation does not protect the head from an excessive step size."}
    ]
  });

  add({
    id: "dp-behavior-cloning-encoder", title: "Size a head on frozen features",
    intro: "The driving policy combines 256 image features with three pose values. Count the inputs and trainable weights of an illustrative two-output policy head while leaving the encoder frozen.",
    controls: [["Pose values", 0, 6, 1, "values"], ["Image features", 64, 512, 64, "features"], ["Hidden units", 16, 256, 16, "units"]],
    metrics: [["Policy input values", "", 0], ["Trainable head parameters", "", 0], ["Hidden units", "", 0]],
    compute: ([pose, features, hidden]) => {const inputs = pose + features; return [inputs, (inputs + 1) * hidden + (hidden + 1) * 2, hidden];},
    model: "Inputs concatenate image features and pose values. This toy head has one dense hidden layer with H units, biases, and two output coordinates. Its trainable parameter count is (inputs + 1) × H + (H + 1) × 2. Frozen encoder parameters are excluded. The lesson’s real head has roughly 108,000 weights and a different architecture. These counts describe only the explicit toy architecture, not that measured network.",
    levels: [
      {task: "Keep 256 image features. Add the pose values needed to reach the lesson’s 259 policy inputs.", start: [0, 256, 128], active: [0], goals: [[0, 259, 259]], hint: "Concatenation preserves every supplied value. Subtract the visual feature count from the target input count.", question: "Does a frozen encoder mean the policy head receives no image information?", choices: ["No, its features remain inputs even though its weights are not updated.", "Yes, freezing deletes the feature vector.", "Yes, only pose values remain available."], answer: 0, why: "Freezing changes which weights are trained. The encoder still processes the image and provides its feature vector to the head."},
      {task: "Design a smaller input vector of exactly 131 values. Keep the 128-unit hidden layer and fit within 18,000 trainable head parameters.", start: [3, 256, 128], active: [0, 1], goals: [[0, 131, 131], [1, null, 18000]], hint: "Halving the 256 image features while retaining the three pose values gives a useful candidate. The first dense layer contains most of these weights.", question: "What can be lost when the visual representation is reduced?", choices: ["The mathematical ability to concatenate inputs.", "Information needed to distinguish important driving situations.", "The expert commands stored in every dataset file."], answer: 1, why: "A smaller representation saves head parameters, but the head cannot use scene clues that the encoder no longer preserves. Parameter savings alone do not prove equivalent control quality."},
      {task: "Restore 259 inputs. Retain at least 64 hidden units while keeping the trainable head at or below 17,000 parameters.", start: [3, 256, 128], active: [0, 1, 2], goals: [[0, 259, 259], [2, 64, null], [1, null, 17000]], hint: "With the input count fixed, head size scales mainly with hidden width. Check the smallest width allowed by the task.", question: "What does meeting this parameter budget establish?", choices: ["The toy head must drive as well as the published system.", "The frozen representation contains every possible task clue.", "The chosen architecture fits the count, while task quality still needs evaluation."], answer: 2, why: "Counting parameters establishes an architectural budget. The useful information in the features and the trained policy’s closed-loop behavior remain separate questions."}
    ]
  });

  add({
    id: "dp-behavior-cloning-newton-connection", title: "Choose the gripper’s training label",
    intro: "In the Newton example the issued close command was 0 mm, while the later achieved opening was 21 mm. Explore how a policy can fit the wrong label perfectly.",
    controls: [["Predicted gripper command", 0, 40, 1, "mm"], ["Issued-command contribution to label", 0, 100, 5, "%"], ["Later achieved opening", 0, 40, 1, "mm"]],
    metrics: [["Squared error against the chosen label", "mm²", 1], ["Error against the issued close command", "mm", 1], ["Later achieved opening", "mm", 1]],
    compute: ([prediction, issuedShare, measured]) => {const label = (1 - issuedShare / 100) * measured; return [(prediction - label) ** 2, Math.abs(prediction), measured];},
    model: "The issued command is fixed at 0 mm. For this diagnostic thought experiment, the target interpolates between that command and the later achieved opening. At 0% it is the measured opening, and at 100% it is the issued command. Squared error scores the chosen target, while command error checks the actual issued command. Intermediate contributions illustrate label contamination, not the Newton data pipeline or a physical gripper model.",
    levels: [
      {task: "Keep the incorrect measurement-based label. Drive its squared training error to zero while the error against the issued command remains 21 mm.", start: [0, 0, 21], active: [0], goals: [[0, 0, 0], [1, 21, 21]], hint: "A model trained against the achieved opening is rewarded for predicting that opening, even though the demonstrator asked to close.", question: "Why can zero training loss be misleading here?", choices: ["Zero loss means the gripper must be closed.", "It proves a fit to the supplied label, which is the wrong command target.", "The numerical loss cannot be computed for millimeters."], answer: 1, why: "The optimization can be correct for an incorrect label. Matching the later measurement does not mean the policy issued the demonstrator’s close command."},
      {task: "Repair the target and prediction together. Reach zero error against both the training label and the issued close command.", start: [21, 0, 21], active: [0, 1], goals: [[0, 0, 0], [1, 0, 0]], hint: "The target should come from what the demonstrator requested at the observation, not what the controller happened to achieve later.", question: "Which value should enter the expert action sequence used to construct a flow target?", choices: ["The issued command after the required preprocessing.", "The achieved opening from an unrelated later step.", "The model’s own previous prediction instead of the demonstration."], answer: 0, why: "The demonstration’s commanded action is the supervision source. For flow matching, that command is then mixed with noise to construct the flow training target."},
      {task: "Change the later achieved opening to at least 30 mm. Still obtain zero training-label error and zero error against the issued close command.", start: [21, 0, 21], active: [0, 1, 2], goals: [[2, 30, null], [0, 0, 0], [1, 0, 0]], hint: "A corrected command label stays at zero even when contact or timing changes the later measurement.", question: "Does this corrected scalar label alone establish the reported stacking success rate?", choices: ["Yes, one matching coordinate reproduces every rollout.", "Yes, all controller and perception errors disappear.", "No, the complete policy and pipeline still need closed-loop evaluation."], answer: 2, why: "The case study’s outcome includes a full action sequence, perception, control, and several pipeline fixes. This exercise isolates one important labeling mistake."}
    ]
  });

  add({
    id: "dp-model-window", title: "Slice a prediction into commands",
    intro: "The model page aligns a 16-slot plan with two observations and executes slots 1 through 8. Change the window lengths and check which slots remain available.",
    controls: [["Observation steps", 1, 4, 1, "steps"], ["Executed action slots", 1, 16, 1, "slots"], ["Predicted action slots", 8, 32, 4, "slots"]],
    metrics: [["First executable slot index", "", 0], ["Unused tail slots", "slots", 0], ["Scalars in the predicted x/y array", "values", 0]],
    compute: ([observations, executed, predicted]) => [observations - 1, predicted - (observations - 1) - executed, 2 * predicted],
    model: "With the alignment shown in the lesson, execution begins at observation count minus one. It consumes the requested number of slots from that index. Unused tail = predicted slots − first executable index − executed slots. A negative tail means the requested slice does not fit. Each action slot has two coordinates. Other slider settings are hypothetical configurations that would need a compatible model and data pipeline.",
    levels: [
      {task: "Match the lesson’s alignment by making slot 1 the first executable slot, while keeping the 16-slot prediction and eight executed moves.", start: [1, 8, 16], active: [0], goals: [[0, 1, 1]], hint: "The first slot aligns with the older observation when the observation history contains two steps.", question: "Why is prediction slot 0 not sent first in this example?", choices: ["It aligns with the older observation rather than the first executable move.", "Every odd-numbered slot is always ignored.", "The network only predicts eight slots."], answer: 0, why: "The model predicts the complete aligned sequence. The executable slice begins at index n_obs_steps − 1, which is one for two observations."},
      {task: "Keep the first executable slot at index 1 and use every remaining slot of the 16-slot prediction. Leave exactly zero unused tail slots.", start: [2, 8, 16], active: [0, 1], goals: [[0, 1, 1], [1, 0, 0]], hint: "One slot lies before the execution start. Count how many of the 16 slots remain from index 1 onward.", question: "What would a negative unused-tail count indicate?", choices: ["Extra commands have appeared without a prediction.", "The requested execution slice is longer than the available prediction.", "The observation history has been deleted."], answer: 1, why: "A negative remainder signals an invalid window request. It does not imply that the policy can execute commands it never predicted."},
      {task: "Build a hypothetical window that starts execution at slot 3, leaves five unused tail slots, and predicts 48 scalar x/y values.", start: [2, 8, 16], active: [0, 1, 2], goals: [[0, 3, 3], [1, 5, 5], [2, 48, 48]], hint: "Two coordinates per slot convert 48 scalars into a prediction horizon. Then account for the slots before execution and the five-slot tail.", question: "Does this valid tensor slice establish that a longer execution horizon is better?", choices: ["Yes, more executed slots always improve feedback.", "Yes, the unused tail determines the task success rate.", "No, feedback delay and task performance must be checked separately."], answer: 2, why: "Window arithmetic checks shape and alignment. How long to execute before observing again is a control decision that requires testing on the task."}
    ]
  });

  add({
    id: "dp-model-loss", title: "Inspect what an averaged noise loss hides",
    intro: "The lesson scores noise prediction over a 16 × 2 action array. Concentrate an error in a few coordinates and inspect how signal fraction changes its effect on a clean estimate.",
    controls: [["Noise prediction error", -1, 1, 0.05, ""], ["Signal fraction ᾱ", 0.04, 0.96, 0.04, ""], ["Coordinates with this error", 1, 32, 1, "coordinates"]],
    metrics: [["Mean squared noise error", "", 4], ["Clean error in an affected coordinate", "", 3], ["Affected share of the action array", "%", 3]],
    compute: ([error, alpha, count]) => [count * error ** 2 / 32, Math.sqrt((1 - alpha) / alpha) * Math.abs(error), count * 100 / 32],
    model: "Only the selected coordinates have the stated noise-prediction error, and all others are exact. The mean noise loss is count × error² / 32. For clean reconstruction from noisy = √ᾱ × clean + √(1 − ᾱ) × noise, a noise error is amplified by √((1 − ᾱ) / ᾱ). This reconstructs one clean estimate at one noise level. It does not simulate all reverse updates or predict task failure from a scalar error.",
    levels: [
      {task: "Keep ᾱ = 0.64 and affect all 32 coordinates. Reduce the mean noise loss to 0.040 within 0.0001 and the clean-coordinate error to 0.150 within 0.001.", start: [0.4, 0.64, 32], active: [0], goals: [[0, 0.0399, 0.0401], [1, 0.149, 0.151]], hint: "At this signal fraction the reconstruction multiplier is 0.6 / 0.8. Halving the noise error quarters its squared loss.", question: "Why does halving a prediction error reduce squared loss by a factor of four?", choices: ["The number of action slots doubles.", "The clean action disappears.", "The error is multiplied by itself in the loss."], answer: 2, why: "For squared error, (e/2)² equals e²/4. This arithmetic does not imply that physical execution error follows the same law."},
      {task: "Keep the mean noise loss at or below 0.040 while making the clean error in an affected coordinate at least 0.600.", start: [0.2, 0.64, 32], active: [0, 1], goals: [[0, null, 0.04], [1, 0.6, null]], hint: "The noise error can stay small while ᾱ decreases. Inspect the denominator in the clean reconstruction multiplier.", question: "Why does a low signal fraction increase sensitivity here?", choices: ["Recovering the clean value divides the residual error by a smaller signal coefficient.", "The squared-noise loss begins counting camera pixels.", "The model is guaranteed to have chosen the wrong route."], answer: 0, why: "The multiplier grows as signal becomes weak relative to noise. This concerns a single reconstructed estimate, not a guaranteed failure of the complete sampler."},
      {task: "Concentrate error in at most 6.25% of the array. Keep mean noise loss at or below 0.025 while an affected coordinate has at least 0.550 clean error.", start: [0.4, 0.64, 32], active: [0, 1, 2], goals: [[2, null, 6.25], [0, null, 0.025], [1, 0.55, null]], hint: "One or two bad coordinates can contribute little to a 32-coordinate average. Inspect their individual reconstruction error as well as the mean.", question: "What should you inspect in addition to the mean training loss?", choices: ["Only the displayed number of decimal places.", "Coordinate or phase-specific errors and closed-loop task outcomes.", "Whether every example has exactly the same random seed."], answer: 1, why: "A mean can hide concentrated mistakes at important action coordinates or transitions. Their practical significance needs task-level evaluation, not only an averaged loss."}
    ]
  });

  add({
    id: "dp-model-network", title: "Separate scene effects from starting noise",
    intro: "In the two-scene illustration, slot 8 ends at y = −0.66 and +0.60, a clean gap of 1.26. Compare that scene contribution with the confounding effect of using different starting noise.",
    controls: [["Denoising illustration step", 0, 10, 1, "step"], ["Low-scene minus high-scene noise", -2, 2, 0.1, ""], ["Gap between clean scene paths", 0.1, 1.5, 0.02, ""]],
    metrics: [["Observed low-minus-high gap", "", 3], ["Gap contributed by the scene paths", "", 3], ["Gap contributed by noise mismatch", "", 3]],
    compute: ([step, mismatch, cleanGap]) => {
      const angle = Math.PI * step / 20;
      const scene = Math.sin(angle) * cleanGap;
      const noise = Math.cos(angle) * mismatch;
      return [scene + noise, scene, noise];
    },
    model: "The illustration uses ᾱ = sin²(π × step / 20). Subtracting the two draft coordinates gives √ᾱ × clean gap + √(1 − ᾱ) × noise mismatch. With matched starting noise, the second term is zero. The default clean gap 1.26 comes from the page’s slot-8 paths. Other gaps and mismatches are counterfactual comparisons. These oracle paths illustrate conditioning and do not train or evaluate the actual U-Net.",
    levels: [
      {task: "Keep the same starting noise in both scenes. Advance until the observed gap reaches 1.260 within 0.001.", start: [0, 0, 1.26], active: [0], goals: [[0, 1.259, 1.261]], hint: "The scene coefficient rises from zero to one. At the clean endpoint the observed gap equals the difference between the clean paths.", question: "Why does shared starting noise make this comparison easier to interpret?", choices: ["It prevents the camera context from changing.", "Its contribution cancels when the two drafts are subtracted.", "It forces all later predicted commands to match."], answer: 1, why: "Matching the noise removes one source of variation. Differences between the two draft coordinates then follow the scene-path contribution in this controlled illustration."},
      {task: "Allow different starting noise. Make the observed gap lie between −0.030 and +0.030 even though the scene-path contribution is at least 0.850.", start: [5, 0, 1.26], active: [0, 1], goals: [[0, -0.03, 0.03], [1, 0.85, null]], hint: "A negative noise mismatch can cancel a positive scene contribution before the final step. Compare their signed values.", question: "Does a nearly zero observed gap prove the scene had no effect?", choices: ["No, the noise mismatch can mask a substantial scene contribution.", "Yes, any two equal numbers must have identical causes.", "Yes, conditioning only begins after the final step."], answer: 0, why: "Different causes can cancel in the observed result. This is why the lesson holds starting noise fixed when comparing scene conditioning."},
      {task: "Create an observed gap between 1.240 and 1.280 using a scene contribution of 0.600–0.800 and a noise contribution of 0.450–0.600.", start: [10, 0, 1.26], active: [0, 1, 2], goals: [[0, 1.24, 1.28], [1, 0.6, 0.8], [2, 0.45, 0.6]], hint: "An observed gap close to 1.26 need not be a fully clean scene effect. Use an intermediate step and split the gap between two contributions.", question: "What would you control when testing whether a real model responds to camera changes?", choices: ["Only the font size of the plot.", "Only the number of rollout videos selected afterward.", "Starting noise and other inputs, alongside the intended camera change."], answer: 2, why: "A controlled comparison isolates the changed input. Separate rollout evaluations can then test whether the resulting plan difference actually helps the task."}
    ]
  });

  add({
    id: "dp-model-sampling", title: "Combine route frequency with noisy evidence",
    intro: "The browser sampler weights example paths by their prior frequency and how well they explain a noisy plan. Work through a two-route version of that Bayesian calculation.",
    controls: [["Upper-route prior share", 0, 100, 5, "%"], ["Residual to the upper-route example", 0, 4, 0.25, ""], ["Gaussian noise standard deviation", 0.25, 2, 0.25, ""]],
    metrics: [["Upper-route posterior share", "%", 2], ["Data likelihood ratio, upper / lower", "×", 3], ["Weighted clean coordinate", "", 3]],
    compute: ([priorPercent, upperResidual, sigma]) => {
      const ratio = Math.exp((1 - upperResidual ** 2) / (2 * sigma ** 2));
      const prior = priorPercent / 100;
      const upper = prior === 0 ? 0 : prior === 1 ? 1 : prior * ratio / (prior * ratio + 1 - prior);
      return [upper * 100, ratio, 1 - 2 * upper];
    },
    model: "The lower-route residual is fixed at 1. Both example likelihoods use equal-variance Gaussian noise, so their ratio is exp((1 − upper residual²) / (2σ²)). Posterior odds equal prior odds times that ratio. The clean-coordinate estimate averages an upper value of −1 and a lower value of +1 using the posterior weights. This is one scalar, two-example inference step. A real action sequence has many coordinates and the learned robot policy supplies a network estimate.",
    levels: [
      {task: "Keep equal residuals for both routes. Set the upper-route posterior to 80%, within 0.01 percentage points.", start: [50, 1, 1], active: [0], goals: [[0, 79.99, 80.01]], hint: "Equal residuals make the data likelihood ratio one. With no preference from the data, the posterior follows the prior.", question: "What decides the weights when both examples explain the observation equally well?", choices: ["Their prior frequencies.", "The alphabetical order of the route names.", "The number of lines drawn in the plot."], answer: 0, why: "Equal likelihoods cancel in the relative weighting, leaving the prior distribution. Evidence can alter that distribution when the examples fit differently."},
      {task: "Make the data favor the upper route by a likelihood ratio of at least 1.5, while its posterior remains between 48% and 52%.", start: [50, 1, 1], active: [0, 1], goals: [[1, 1.5, null], [0, 48, 52]], hint: "A prior that favors the lower route can offset data evidence favoring the upper route. Inspect both quantities separately.", question: "Why can the posterior remain near 50% despite evidence favoring one route?", choices: ["The sampler must discard all priors.", "The prior and the likelihood can pull in opposite directions.", "A likelihood ratio above one always fixes the posterior at 100%."], answer: 1, why: "Bayesian weighting combines prior odds with evidence. A less frequent route can gain probability without necessarily becoming overwhelmingly likely."},
      {task: "Reach an upper-route posterior between 95% and 96% with a data likelihood ratio of at least 300.", start: [50, 1, 1], active: [0, 1, 2], goals: [[0, 95, 96], [1, 300, null]], hint: "A smaller noise scale makes a residual difference more decisive. To stop strong evidence short of 100%, begin with a small prior share.", question: "Does a sharply concentrated toy posterior guarantee the robot will complete the push?", choices: ["Yes, a probability above 95% is a task-success measurement.", "Yes, two example paths describe every possible contact.", "No, it expresses confidence under this limited example and noise model."], answer: 2, why: "Posterior route weights depend on the assumed model and examples. Contact dynamics, scene variation, and controller execution still require task-level evaluation."}
    ]
  });

  add({
    id: "dp-model-notebook", title: "Audit the mix of evaluation starts",
    intro: "The implementation notes recommend checking task outcomes from multiple starting poses. See how an aggregate success rate can hide poor performance on one group of starts.",
    controls: [["Success on easier starts", 0, 100, 5, "%"], ["Success on harder starts", 0, 100, 5, "%"], ["Harder starts in the reported mix", 0, 100, 5, "%"]],
    metrics: [["Success in the reported mix", "%", 1], ["Success in an equal-group test", "%", 1], ["Success in the weaker group", "%", 1]],
    compute: ([easy, hard, hardShare]) => [(1 - hardShare / 100) * easy + hardShare / 100 * hard, (easy + hard) / 2, Math.min(easy, hard)],
    model: "The reported score is a weighted average of two assumed group success rates. An equal-group test gives each group half the weight, and the weaker-group score is the smaller rate. These rates are hypothetical task outcomes, not the paper’s results or values inferred from training loss. The calculation excludes finite-sample uncertainty and within-group variation. It isolates the effect of selecting evaluation starting states.",
    levels: [
      {task: "Keep the harder-group rate at 20% and use an equal mix. Raise easier-group performance until reported success reaches exactly 50%.", start: [60, 20, 50], active: [0], goals: [[0, 50, 50]], hint: "With equal weights, the two success rates must average to 50%.", question: "Does a 50% aggregate score mean both groups succeed half the time?", choices: ["Yes, averaging forces the groups to agree.", "No, different group rates can have the same average.", "Yes, all starting poses have the same difficulty."], answer: 1, why: "An average collapses variation across starts. Here a strong easier group can coexist with a weak harder group while producing a moderate overall score."},
      {task: "Improve both groups. Reach at least 80% success on an equal-group test while keeping the weaker group at or above 70%.", start: [80, 20, 50], active: [0, 1], goals: [[1, 80, null], [2, 70, null]], hint: "The weaker-group requirement prevents compensating for poor hard-start performance only by improving easy starts.", question: "Why inspect the weaker group as well as the mean?", choices: ["It exposes a failure mode that a strong group can conceal in the average.", "It replaces the need to execute any policy rollouts.", "It proves that every individual start will succeed."], answer: 0, why: "Group-level checks reveal uneven task competence. They still summarize multiple starts and do not prove success on every individual case."},
      {task: "Construct a misleading report. Reach at least 90% reported success while equal-group success is at most 65% and the weaker group succeeds at most 30% of the time.", start: [80, 20, 50], active: [0, 1, 2], goals: [[0, 90, null], [1, null, 65], [2, null, 30]], hint: "Make one group strong, leave the other weak, and put relatively little weight on the weak group in the reported mix.", question: "What makes policy comparisons easier to trust?", choices: ["Selecting only the starts where each method looks strongest.", "Replacing rollout outcomes with the smallest observed training loss.", "Using a stated, matched distribution of starts and reporting important subgroup outcomes."], answer: 2, why: "Matched evaluation conditions make aggregate differences interpretable. Reporting subgroup outcomes makes it harder for an easy test mix to hide a persistent weakness."}
    ]
  });

  add({
    id:'dp-activities-predict', title:'Decide when to return to the block',
    intro:'Model the recovery in the clip with a simple rule. The controller returns when its estimate of the block’s leftward shift exceeds a tolerance. A positive camera bias exaggerates the shift.',
    controls:[['Actual shift',0,20,1,'px'],['Return tolerance',0,12,1,'px'],['Camera bias',-5,5,1,'px']],
    metrics:[['Margin over tolerance','px',0],['Estimated shift','px',0],['Actual margin','px',0]],
    compute:([d,t,b]) => [d+b-t,d+b,d-t],
    model:'Estimated shift = actual shift + signed bias. Return if estimated shift − tolerance is strictly positive. This hypothetical rule explores a decision boundary. The video alone does not reveal the robot’s internal decision process.',
    levels:[
      task([3,6,0],[0],[exact(0,1)],'Find the smallest whole-pixel shift that makes the controller return.','Equality stays in the finish routine. Cross the tolerance by one pixel.','What prompts the return in this rule?',
        'An estimated shift beyond tolerance','The decision compares the current observation with the tolerated displacement.','The length of the video','Reaching exactly six pixels'),
      task([7,3,0],all,[exact(0,0),exact(1,9)],'Place a 9 px observed shift exactly on the decision boundary.','Set tolerance equal to the shift.','What happens at equality?',
        'The controller continues toward the finish','The rule uses a strict greater-than comparison. A non-strict comparison would return here.','The controller always returns','The camera bias changes automatically'),
      task([9,4,0],three,[max(0,0),min(2,3)],'Make the controller miss a displacement at least 3 px beyond the true tolerance.','Try a negative bias large enough to mask a real displacement.','What would expose this failure in an experiment?',
        'Independent measurements of the block position','Comparing the decision to the same biased sensor can hide a missed recovery. Independent ground truth reveals it.','Counting controller decisions alone','Scoring only the original undisturbed clip')
    ]
  });

  add({
    id:'dp-activities-draw', title:'Test an averaged route against the obstacle',
    intro:'At x = 300 the obstacle is centered at y = 130 with radius 44. Both route endpoints on this vertical slice clear the obstacle. Test their pointwise average.',
    controls:[['Upper route y',10,80,5,'px'],['Lower route y',180,250,5,'px'],['Fingertip radius',0,12,1,'px']],
    metrics:[['Mean route y','px',1],['Mean clearance','px',1],['Worst original clearance','px',1]],
    compute:([a,b,r]) => [(a+b)/2,Math.abs((a+b)/2-130)-44-r,Math.min(130-a,b-130)-44-r],
    model:'Clearance on the centerline is |y − 130| minus the obstacle and fingertip radii. A positive value means separation on that slice. This calculation does not certify the rest of either drawn path.',
    levels:[
      task([20,190,0],[0],[exact(0,130)],'Make the average cross the exact center of the obstacle.','The upper and lower heights must sum to 260.','Why does the mean collide?',
        'The two routes pass on opposite sides','Averaging can erase the decision about which side to take.','Both originals must collide','The obstacle changes size'),
      task([30,210,0],all,[min(2,40),exact(0,130)],'Give both originals at least 40 px clearance while their average still hits the center.','Move the two paths outward by equal amounts from the center.','Would duplicating both examples equally fix the mean?',
        'No, their relative weights stay equal','Repeating every example equally leaves the same arithmetic mean.','Yes, more samples remove all collisions','Yes, every route becomes wider'),
      task([50,210,0],three,[exact(1,-52),exact(0,130),min(2,45)],'Center the mean, give it −52 px clearance, and leave at least 45 px for each original fingertip.','Set the radius from the desired negative clearance, then separate the routes.','What changes when the fingertip has a nonzero radius?',
        'Its center needs extra clearance','A finite fingertip touches the obstacle before its center reaches the obstacle boundary.','The obstacle center moves','The average route automatically detours')
    ]
  });

  add({
    id:'dp-activities-score', title:'Rebuild the score from pixel counts',
    intro:'Count pixels shared by both masks, plus the pixels unique to the block and the target. Reconstruct intersection over union (IoU) without moving the block.',
    controls:[['Shared pixels',10,100,5,'px'],['Block only',0,80,5,'px'],['Target only',0,80,5,'px']],
    metrics:[['IoU','%',2],['Union','px',0],['Target covered','%',2]],
    compute:([i,a,b]) => [100*i/(i+a+b),i+a+b,100*i/(i+b)],
    model:'IoU = shared / (shared + block only + target only). Target coverage uses shared / (shared + target only). These synthetic mask counts permit unequal areas, as can happen with segmented images.',
    levels:[
      task([20,10,10],[0],[exact(0,80)],'Reach 80% IoU while each mask has ten unique pixels.','The shared area must be four times the total unique area.','Why count shared pixels just once in the denominator?',
        'The union includes each pixel once','Adding both mask areas directly would double-count their intersection.','The intersection is empty','The target is always larger'),
      task([20,10,20],all,[exact(0,50),exact(1,120)],'Build a union of 120 pixels with 50% IoU.','Half the union must be shared. Subtract the fixed target-only count from the remainder.','Which errors reduce IoU?',
        'Both uncovered target and excess block pixels','Either type of unique pixel enlarges the union without increasing the intersection.','Only uncovered target pixels','Only excess block pixels'),
      task([30,0,20],three,[exact(0,60),exact(2,75),exact(1,100)],'Make coverage 75% while IoU is 60% and the union is 100 pixels.','Start with 60 shared pixels. The target must contain 80 pixels.','Why can coverage exceed IoU?',
        'Coverage ignores block-only pixels','The coverage denominator omits the block area outside the target. IoU penalizes that area.','Coverage counts the intersection twice','IoU uses only target pixels')
    ]
  });

  add({
    id:'dp-activities-horizons', title:'Audit the 30 paired trials',
    intro:'Compare four-move and eight-move replanning on the same 30 initial poses. Set the win and tie counts, then see how the denominator changes the headline.',
    controls:[['Four-move wins',0,20,1,''],['Tied pairs',0,9,1,'']],
    metrics:[['Eight-move wins','',0],['Eight wins among decisions','%',2],['Eight wins among all pairs','%',2]],
    compute:([a,t]) => [30-a-t,100*(30-a-t)/(30-t),100*(30-a-t)/30],
    model:'Every pair is either a four-move win, an eight-move win or a tie. The decisive rate excludes ties. Only 11 four-move wins and three ties reproduce the measured counts. Other settings are hypothetical.',
    levels:[
      task([4,3],[0],[exact(0,16)],'Recreate the recorded result of 16 eight-move wins with three ties.','Remove ties and eight-move wins from 30.','How many poses favored four moves?',
        '11','The two win counts plus three ties add up to 30.','14','27'),
      task([11,3],all,[exact(1,50),exact(0,12)],'Create an even split among decisive pairs, with 12 eight-move wins.','An even split means both methods have 12 wins.','Why is the all-pairs rate below 50%?',
        'Ties remain in the all-pairs denominator','There are 24 decisive trials out of 30. Twelve wins are 40% of all pairs.','There are more eight-move wins','The guide dropped six poses entirely'),
      task([16,1],all,[min(1,60),max(2,50)],'Give eight moves at least 60% of decisive wins while keeping its share of all pairs at or below 50%.','Try 15 wins out of 25 decisive pairs.','Do these counts establish the larger average overlap?',
        'No, the margins of victory are missing','Many small wins can be outweighed by a few large losses. Inspect the paired overlap differences.','Yes, the more frequent winner must have the higher mean','Yes, the number of ties fixes the margins')
    ]
  });
})();
