## Lesson 11: Model Serving and Deployment

An inference engine on one GPU can answer requests, but a public service has to meet stricter conditions. Demand changes during the day, hardware fails, new model versions are released, and some users send harmful input. **Model serving** covers the complete system that keeps a model available, fast and safe under these conditions.

This final lesson combines the results of the course. It describes the path of a request through a production system and calculates the number of GPUs that a given demand requires. It then examines what happens when demand rises or a server fails. The companion notebook implements the calculations and a small simulation of a request queue.

**Reading time:** about 22 minutes

**Companion notebook:** [`labs/llm_inference_11_serving.ipynb`](../../labs/llm_inference_11_serving.ipynb)

### Learning objectives

After this lesson, you will be able to:

- Trace a request from the client through the gateway and load balancer to a replica.
- Define service-level indicators, objectives and agreements.
- Calculate the number of replicas for a given demand, with a reserve for failures.
- Explain why waiting time rises sharply when utilization approaches 100%.
- Compare routing strategies, and plan autoscaling, monitoring and security.

### The service used in this lesson

| Property | Value |
| --- | --- |
| Model | `meta-llama/Llama-3.1-8B` in FP16 |
| Size of the weights | 16.06 GB |
| Demand | 12 requests per second |
| Average output | 200 tokens per request |
| Throughput of one replica | 1,000 tokens per second |
| Cost of one replica | 2 US dollars per hour |

The demand, throughput and cost are **illustrative planning values, not measurements**. In a real project, the throughput comes from a benchmark of the kind described in Module 10.

### 1. The path of a request

A production system adds several components around the inference engine:

| Component | Responsibility |
| --- | --- |
| Client | Sends the request and displays the streamed tokens |
| Gateway | Checks identity, applies limits per user and validates the input |
| Load balancer | Selects the replica that will process the request |
| Replica | One running copy of the model with its inference engine and GPU |
| Monitoring | Collects metrics, logs and alerts from every component |

A **replica** may use one GPU or, for a large model, several. Replicas are independent, so the failure of one does not stop the others. The response is usually **streamed**, which means that each token is sent as soon as it is generated. Users then experience the time to first token as the response time, rather than the time to the complete answer.

### 2. Defining the required service

"Fast enough" must be expressed as a number before a system can be planned. Three terms are used for this purpose:

- A **service-level indicator (SLI)** is a measured value, such as the time to first token.
- A **service-level objective (SLO)** is the internal target, such as "95% of requests receive the first token within 1 second".
- A **service-level agreement (SLA)** is a contract with the customer. It states the consequences, such as a refund, if the service misses the agreed level.

The SLO should be stricter than the SLA, so that the team can react before the contract is broken. Availability is described in the same way. An availability of 99.9% permits 43 minutes of interruption in a month of 30 days.

### 3. Planning the capacity

The demand is expressed in tokens per second and compared with the throughput of one replica:

> replicas = ⌈ requests per second × tokens per request / (throughput per replica × target utilization) ⌉

The **target utilization** is the share of the capacity that is planned for normal operation. It must be below 100%, because requests do not arrive at even intervals. A further replica is usually added so that the service continues to meet its objective when one fails. This rule is called **N + 1 redundancy**.

### 4. Why full utilization causes long queues

Requests arrive at irregular times. When a replica has little spare capacity, a short group of arrivals forms a queue that dissolves slowly. A basic result from queueing theory describes the effect for a single server with random arrivals. The average time in the system, compared with the pure processing time, is:

> time factor = 1 / (1 − *ρ*)

The symbol *ρ* is the utilization, written as a value between 0 and 1.

| Utilization *ρ* | 50% | 70% | 80% | 90% | 95% |
| --- | --- | --- | --- | --- | --- |
| Time factor | 2.0 | 3.3 | 5.0 | 10.0 | 20.0 |

A real inference engine processes many requests at once, so the exact values differ. The shape of the relationship remains: the last few percent of utilization cost much more latency than the first.

### 5. Routing requests to replicas

The load balancer can choose a replica in several ways:

| Strategy | Rule | Property |
| --- | --- | --- |
| Round robin | Each replica in turn | Simple; ignores that some requests are much longer |
| Least busy | The replica with the fewest active and waiting requests | Balances requests of different lengths |
| Prefix-aware | A replica that probably holds the prefix in its KV cache, unless it is overloaded | Shortens prefill; needs information about the caches |

Round robin works well for ordinary web requests, which take similar times. LLM requests differ much more, because one answer may contain ten tokens and another a thousand. Prefix-aware routing extends the prefix caching of Module 9 from one replica to a group.

### 6. Reacting to changing demand

**Autoscaling** changes the number of replicas automatically. Suitable signals are the number of waiting requests and the use of the KV cache. The utilization reported by the GPU is a weaker signal, because it can be high even with a small batch.

A new replica is not available immediately. The **cold start** includes obtaining a GPU, starting the software and loading the weights. Loading alone takes 16.06 GB / 2 GB per second = **8.0 seconds** at an assumed read rate of 2 GB per second, and the other steps are often longer. Autoscaling can therefore follow the daily pattern of demand, but it is too slow for a sudden burst.

For the period until new capacity is ready, a system needs **admission control**. The gateway limits the length of the queue and rejects further requests with a clear error, usually HTTP status 429 or 503. Rejecting a few requests quickly is better than letting every request exceed its target.

### 7. Reliability, monitoring and security

**Reliability** depends on preparation for failure:

- **Health checks** remove a replica from the load balancer when it does not respond. A separate readiness check keeps a new replica out until its weights are loaded.
- **Retries** send a failed request to another replica. They need a limit, because unlimited retries increase the load on a system that is already overloaded.
- **Gradual releases** send a small share of the traffic to a new version first. The old version remains available for a quick return.

**Monitoring** should cover the metrics of Module 10 as percentiles, together with queue length, KV cache use, preemptions, errors and cost. An alert should refer to the SLO, because users notice slow answers and not a busy processor.

**Security** has requirements that are specific to language models. Every request needs authentication and a limit on tokens as well as on the number of requests. Text from users or documents can contain instructions that try to change the behaviour of the model, which is called **prompt injection**. The output must therefore not be trusted automatically, especially when it controls other programs. Prompts can contain personal data, so logs need restricted access and a defined deletion period.

### Worked example: capacity and cost

The sandbox below runs a complete service for 60 simulated seconds. The learner chooses the traffic, model, routing and number of replicas, can stop a replica during the run, and sees whether the SLO is met.

*\[Interactive sandbox goes here: `<agenticed-inf-sla-sandbox>`\]*

The default run contains a burst of 24 requests per second. In this simulation, four replicas meet the target for 73.4% of the requests and five replicas for 99.6%. Both configurations have enough capacity on average, but only the second can follow the burst.

#### Step 1: Calculate the demand

12 requests per second × 200 tokens = **2,400 tokens per second**.

#### Step 2: Calculate the number of replicas

With a target utilization of 70%, one replica provides 1,000 × 0.7 = 700 tokens per second for normal operation. The service needs ⌈2,400 / 700⌉ = ⌈3.43⌉ = **4 replicas**.

#### Step 3: Add the reserve

One additional replica for failures gives **5 replicas**. Normal utilization is 2,400 / 5,000 = 48%. If one replica fails, the remaining four operate at 60%, which is still below the target utilization.

#### Step 4: Calculate the cost

Five replicas cost 5 × 2 = 10 dollars per hour. The service generates 2,400 × 3,600 = 8.64 million tokens per hour, so the cost is 10 / 8.64 = **1.16 dollars per million tokens**. A replica that was always fully used would cost only 2 / 3.6 = 0.56 dollars per million tokens. The difference is the price of short queues and of tolerance for failures.

### Changing one input: the target utilization

The next table keeps the demand of 2,400 tokens per second and changes only the target utilization. The reserve for failures is not included.

| Target utilization | Replicas | Actual utilization | Time factor | Cost per million tokens |
| --- | --- | --- | --- | --- |
| 50% | 5 | 48% | 1.9 | $1.16 |
| 70% | 4 | 60% | 2.5 | $0.93 |
| 90% | 3 | 80% | 5.0 | $0.69 |

The highest target saves 40% of the cost compared with the lowest, but the time factor is 2.6 times as high. The system also has less capacity for bursts: if one of three replicas fails, the remaining two would need to operate at 120%, and the queue would grow without limit.

### Consequences for deployment

A new service can be planned in the following order:

1. Define the SLO and collect realistic prompt and output lengths.
2. Choose a model and precision that meet the quality requirement and fit in memory.
3. Measure the throughput of one replica at which the SLO is still met.
4. Calculate the number of replicas and add the reserve.
5. Set limits for context length, output length, queue length and tokens per user.
6. Test the service with increasing load, and stop a replica during the test.
7. Release gradually, monitor the SLO and repeat the calculation when the demand changes.

Each step uses results from earlier modules. Memory calculation, quantization, paged KV caches, continuous batching and benchmarking all determine the throughput of one replica. The number of replicas then determines what the service costs.

### Recap

- A production service consists of a **gateway**, a **load balancer**, several **replicas** and **monitoring**.
- An **SLO** turns "fast enough" into a measurable target. An **SLA** adds contractual consequences.
- In the worked example, 2,400 tokens per second need 4 replicas at a target utilization of 70%, and 5 with **N + 1 redundancy**.
- Waiting time rises sharply as utilization approaches 100%, so spare capacity is part of the plan.
- **Autoscaling** follows slow changes in demand. **Admission control** protects the service during sudden bursts.
- Authentication, token limits, careful treatment of model output and protected logs are part of the deployment.

### Key terms

| Term | Definition |
| --- | --- |
| Model serving | Operating a model as an available, reliable and secure service |
| Gateway | The component that authenticates requests and applies limits |
| Load balancer | The component that assigns each request to a replica |
| Replica | One running copy of the model with its engine and hardware |
| Streaming | Sending each token to the client as soon as it is generated |
| Service-level indicator (SLI) | A measured value that describes the quality of the service |
| Service-level objective (SLO) | The internal target for an indicator |
| Service-level agreement (SLA) | A contract that defines consequences for missing the agreed level |
| Target utilization | The share of the capacity planned for normal operation |
| N + 1 redundancy | Providing one more replica than normal operation requires |
| Autoscaling | Changing the number of replicas automatically with the demand |
| Cold start | The time until a new replica can accept requests |
| Admission control | Limiting or rejecting requests when the system is overloaded |
| Prompt injection | Input that contains instructions intended to change the behaviour of the model |

## Sources

- [Service level objectives (Google, Site Reliability Engineering)](https://sre.google/sre-book/service-level-objectives/): indicators, objectives and agreements.
- [Handling overload (Google, Site Reliability Engineering)](https://sre.google/sre-book/handling-overload/): limits, rejection and retries.
- [Horizontal Pod Autoscaling (Kubernetes documentation)](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/): changing the number of replicas automatically.
- [Production metrics (vLLM documentation)](https://docs.vllm.ai/en/latest/usage/metrics.html): metrics for latency, queue length, KV cache use and preemption.
- [OWASP Top 10 for LLM Applications (OWASP)](https://genai.owasp.org/llm-top-10/): prompt injection and other security risks.
- [meta-llama/Llama-3.1-8B model card (Hugging Face)](https://huggingface.co/meta-llama/Llama-3.1-8B): the model used in the calculations.
- Worked-example values: calculated from illustrative planning values and reproduced in `labs/llm_inference_11_serving.ipynb`.
