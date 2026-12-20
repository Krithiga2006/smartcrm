package crm;

import static crm.App.*;

import java.util.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
@Transactional
class Api {
  final Crm c;

  Api(Crm c) {
    this.c = c;
  }

  @GetMapping("/{kind}")
  Object list(
      @PathVariable String kind,
      @RequestParam(defaultValue = "") String q,
      @RequestParam(defaultValue = "") String status,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "100") int size,
      @RequestParam(defaultValue = "id") String sort) {
    if (List.of("dashboard", "reports").contains(kind)) {
      var m = new HashMap<String, Object>();
      for (var k : Crm.kinds) m.put(k, c.list(k));
      return m;
    }
    return c.list(kind).stream()
        .filter(
            x ->
                (status.isBlank() || status.equals(x.status))
                    && (x.name + " " + x.email + " " + x.data)
                        .toLowerCase()
                        .contains(q.toLowerCase()))
        .sorted(
            Comparator.comparing(
                    (Item x) ->
                        sort.equals("score")
                            ? Objects.requireNonNullElse(x.score, 0).longValue()
                            : x.id)
                .reversed())
        .skip((long) page * size)
        .limit(Math.min(size, 500))
        .toList();
  }

  @GetMapping(value = "/leads/export", produces = "text/csv")
  String csv() {
    var out =
        new StringBuilder(
            "name,email,phone,business,title,industry,source,status,engagement,activity,score,temperature\r\n");
    for (var l : c.list("leads")) {
      String[] fields = {
        l.name,
        l.email,
        l.get("phone"),
        l.get("business"),
        l.get("title"),
        l.get("industry"),
        l.get("source"),
        l.status,
        l.get("engagement"),
        l.get("activity"),
        l.score.toString(),
        l.temperature
      };
      out.append(
              Arrays.stream(fields)
                  .map(
                      s ->
                          "\""
                              + (s.matches("(?s)^[\\s=+@-].*") ? "'" : "")
                              + s.replace("\"", "\"\"")
                              + "\"")
                  .collect(java.util.stream.Collectors.joining(",")))
          .append("\r\n");
    }
    return out.toString();
  }

  @GetMapping("/{kind}/{id}")
  Item one(@PathVariable String kind, @PathVariable long id) {
    return c.read(kind, id);
  }

  @PostMapping("/{kind}")
  @ResponseStatus(org.springframework.http.HttpStatus.CREATED)
  Item create(@PathVariable String kind, @RequestBody Item input) {
    return c.write(kind, null, input);
  }

  @PutMapping("/{kind}/{id}")
  Item edit(@PathVariable String kind, @PathVariable long id, @RequestBody Item input) {
    return c.write(kind, id, input);
  }

  @DeleteMapping("/{kind}/{id}")
  void delete(@PathVariable String kind, @PathVariable long id) {
    c.remove(kind, id);
  }

  @PostMapping("/{resource:leads|contacts}/import")
  List<Item> load(@PathVariable String resource, @RequestBody List<Item> rows) {
    check(rows.size() <= 500, "Maximum 500 rows");
    return rows.stream().map(x -> c.write(resource, null, x)).toList();
  }

  @PostMapping("/leads/{id}/convert")
  Item convert(@PathVariable long id) {
    return c.convert(id);
  }

  @PostMapping("/leads/{id}/recalculate")
  Object score(@PathVariable long id) {
    return c.score(c.read("leads", id), c.rule(), true);
  }

  @GetMapping("/leads/{id}/breakdown")
  Object breakdown(@PathVariable long id) {
    return Scoring.evaluate(c.read("leads", id), c.rule(), java.time.LocalDate.now());
  }

  @GetMapping("/{kind}/{id}/history")
  Object history(@PathVariable String kind, @PathVariable long id) {
    c.read(kind, id);
    return c.sql()
        .queryForList(
            "select e.action,e.created,e.details::text as details,u.name from events e left join"
                + " users u on u.id=e.actor where item=? order by e.id desc",
            id);
  }

  @PostMapping("/emails/{id}/send")
  Item send(@PathVariable long id) {
    return c.send(c.read("emails", id));
  }
}
