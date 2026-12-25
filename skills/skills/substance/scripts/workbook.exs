# SPDX-License-Identifier: MPL-2.0
# SPDX-FileCopyrightText: 2026 metadatastician
#
# workbook.exs: write a review workbook (.xlsx) with live formulas.
#
#   elixir workbook.exs --inputs TABLE.csv --identities IDS.txt \
#       [--assumptions ASSUMPTIONS.csv] [--grades GRADES.csv] --out OUT.xlsx
#
# Sheets:
#   Inputs       the table as given (first column = row labels; other
#                columns = periods). Typed values, because they are inputs.
#   Assumptions  key, value, unit, source, date. Each value cell gets a
#                workbook name equal to its key, so formulas can say
#                lease_rent_monthly instead of Assumptions!B4.
#   Identities   one row per identity and period: the difference
#                (total minus parts) as a formula, and a status formula that
#                says holds or FAILS against the tolerance.
#   Grades       label, period, source grade, form grade, warnings, note.
#                Copied from GRADES.csv when given; otherwise headers only.
#
# The script reads its inputs and writes only OUT. It refuses to write into
# the folder that holds the inputs. It needs network access the first time,
# for Mix.install to fetch Elixlsx from hex.pm.
#
# Elixlsx 0.6.0 has no call for workbook names, so after writing, this
# script adds a <definedNames> block to xl/workbook.xml with Erlang's :zip.
# LibreOffice evaluates the formulas and the names (tested on 0.6.0).
# Elixlsx 0.6.0 does not escape formula text for XML, so formulas here never
# use the characters < or &.

Mix.install([{:elixlsx, "0.6.0"}])

defmodule Substance.Workbook do
  alias Elixlsx.{Sheet, Workbook}

  def main(argv) do
    {opts, _, bad} =
      OptionParser.parse(argv,
        strict: [inputs: :string, identities: :string, assumptions: :string, grades: :string, out: :string]
      )

    if bad != [] or is_nil(opts[:inputs]) or is_nil(opts[:identities]) or is_nil(opts[:out]) do
      IO.puts(:stderr, "usage: elixir workbook.exs --inputs T.csv --identities I.txt [--assumptions A.csv] [--grades G.csv] --out O.xlsx")
      System.halt(2)
    end

    out = Path.expand(opts[:out])
    src = Path.dirname(Path.expand(opts[:inputs]))
    if Path.dirname(out) == src or String.starts_with?(out, src <> "/") do
      IO.puts(:stderr, "workbook.exs: refusing to write inside the source folder #{src}")
      System.halt(2)
    end

    [header | rows] = read_csv(opts[:inputs])
    ids = read_identities(opts[:identities])
    assumptions = if opts[:assumptions], do: read_csv(opts[:assumptions]), else: [["key", "value", "unit", "source", "date"]]
    grades = if opts[:grades], do: read_csv(opts[:grades]), else: [["label", "period", "source", "form", "warnings", "note"]]

    row_of = rows |> Enum.with_index(2) |> Map.new(fn {[label | _], i} -> {label, i} end)
    periods = header |> tl() |> Enum.with_index(2)

    inputs_sheet = sheet_from_rows("Inputs", [header | Enum.map(rows, &typed_row/1)])
    {assump_sheet, names} = assumptions_sheet(assumptions)
    ident_sheet = identities_sheet(ids, row_of, periods)
    grades_sheet = sheet_from_rows("Grades", grades)

    wb =
      struct(Workbook, [])
      |> Workbook.append_sheet(inputs_sheet)
      |> Workbook.append_sheet(assump_sheet)
      |> Workbook.append_sheet(ident_sheet)
      |> Workbook.append_sheet(grades_sheet)

    {:ok, _} = Elixlsx.write_to(wb, out)
    add_names(out, names)
    IO.puts("written: #{out} (sheets Inputs, Assumptions, Identities, Grades; #{length(ids)} identities; #{length(names)} named cells)")
  end

  # ---- reading ----
  def read_csv(path) do
    path
    |> File.read!()
    |> String.replace_prefix("\uFEFF", "")
    |> String.split(~r/\r?\n/)
    |> Enum.reject(&(String.trim(&1) == ""))
    |> Enum.map(&split_line/1)
  end

  defp split_line(line), do: split_line(String.graphemes(line), "", [], false)
  defp split_line([], f, acc, _), do: Enum.reverse([String.trim(f) | acc])
  defp split_line(["\"", "\"" | t], f, acc, true), do: split_line(t, f <> "\"", acc, true)
  defp split_line(["\"" | t], f, acc, q), do: split_line(t, f, acc, not q)
  defp split_line(["," | t], f, acc, false), do: split_line(t, "", [String.trim(f) | acc], false)
  defp split_line([c | t], f, acc, q), do: split_line(t, f <> c, acc, q)

  def read_identities(path) do
    path
    |> File.read!()
    |> String.replace_prefix("\uFEFF", "")
    |> String.split(~r/\r?\n/)
    |> Enum.map(&(&1 |> String.replace(~r/#.*/, "") |> String.trim()))
    |> Enum.reject(&(&1 == ""))
    |> Enum.map(fn line ->
      tokens = String.split(line, ~r/\s+/)
      {tol_tokens, terms} = Enum.split_with(tokens, &String.starts_with?(&1, "~"))
      tol = case tol_tokens do
        [t | _] -> parse_num(String.trim_leading(t, "~")) || 0.01
        [] -> 0.01
      end
      [total | parts] = terms
      parts = Enum.map(parts, fn p -> if String.starts_with?(p, "-"), do: {"-", String.trim_leading(p, "-")}, else: {"+", p} end)
      %{total: total, parts: parts, tol: tol, text: line}
    end)
  end

  defp parse_num(s) do
    t = s |> String.trim() |> String.replace(~r/^£/, "") |> String.replace(",", "")
    {t, neg} = if String.match?(t, ~r/^\(.*\)$/), do: {String.slice(t, 1..-2//1), true}, else: {t, false}
    case Float.parse(t) do
      {v, ""} -> if neg, do: -v, else: v
      _ -> nil
    end
  end

  defp typed_row([label | vals]), do: [label | Enum.map(vals, fn v -> parse_num(v) || v end)]

  # ---- sheets ----
  defp sheet_from_rows(name, rows) do
    rows
    |> Enum.with_index(1)
    |> Enum.reduce(Sheet.with_name(name), fn {row, r}, sh ->
      row
      |> Enum.with_index(1)
      |> Enum.reduce(sh, fn {v, c}, s2 -> if v == "", do: s2, else: Sheet.set_cell(s2, ref(c, r), v) end)
    end)
  end

  defp assumptions_sheet([header | rows]) do
    sh = sheet_from_rows("Assumptions", [header])
    {sh, names} =
      rows
      |> Enum.with_index(2)
      |> Enum.reduce({sh, []}, fn {[key, value | rest], r}, {s, names} ->
        s = Sheet.set_cell(s, ref(1, r), key)
        s = Sheet.set_cell(s, ref(2, r), parse_num(value) || value)
        s = rest |> Enum.with_index(3) |> Enum.reduce(s, fn {v, c}, s2 -> Sheet.set_cell(s2, ref(c, r), v) end)
        name = key |> String.replace(~r/[^A-Za-z0-9_]/, "_")
        {s, [{name, "Assumptions!$B$#{r}"} | names]}
      end)
    {sh, Enum.reverse(names)}
  end

  defp identities_sheet(ids, row_of, periods) do
    head = ["identity", "period", "difference (total minus parts)", "tolerance", "status"]
    sh = sheet_from_rows("Identities", [head])

    {sh, _} =
      for(id <- ids, {period, col} <- periods, do: {id, period, col})
      |> Enum.reduce({sh, 2}, fn {id, period, col}, {s, r} ->
        cells = [id.total | Enum.map(id.parts, &elem(&1, 1))]
        missing = Enum.reject(cells, &Map.has_key?(row_of, &1))
        s = Sheet.set_cell(s, ref(1, r), id.text) |> Sheet.set_cell(ref(2, r), period)

        s =
          if missing == [] do
            at = fn label -> "Inputs!" <> ref(col, row_of[label]) end
            parts = Enum.map_join(id.parts, "", fn {sign, l} -> sign <> at.(l) end)
            blanks = Enum.map_join(cells, "+", fn l -> "ISBLANK(#{at.(l)})" end)
            s
            |> Sheet.set_cell(ref(3, r), {:formula, "IF((#{blanks})>0,\"blank\",#{at.(id.total)}-(0#{parts}))"})
            |> Sheet.set_cell(ref(4, r), id.tol)
            |> Sheet.set_cell(ref(5, r), {:formula, "IF(#{ref(3, r)}=\"blank\",\"has a blank: see the check report\",IF(ABS(#{ref(3, r)})>#{ref(4, r)},\"FAILS\",\"holds\"))"})
          else
            Sheet.set_cell(s, ref(3, r), "not run: labels not in Inputs: " <> Enum.join(missing, " "))
          end

        {s, r + 1}
      end)

    sh
  end

  defp ref(col, row), do: col_letters(col) <> Integer.to_string(row)
  defp col_letters(n) when n <= 26, do: <<?A + n - 1>>
  defp col_letters(n), do: col_letters(div(n - 1, 26)) <> col_letters(rem(n - 1, 26) + 1)

  # ---- workbook names (Elixlsx 0.6.0 cannot write them) ----
  defp add_names(_path, []), do: :ok
  defp add_names(path, names) do
    {:ok, files} = :zip.extract(String.to_charlist(path), [:memory])
    block =
      "<definedNames>" <>
        Enum.map_join(names, "", fn {n, r} -> "<definedName name=\"#{n}\">#{r}</definedName>" end) <>
        "</definedNames>"
    files =
      Enum.map(files, fn
        {~c"xl/workbook.xml", xml} -> {~c"xl/workbook.xml", String.replace(xml, "</sheets>", "</sheets>" <> block, global: false)}
        other -> other
      end)
    File.rm!(path)
    {:ok, _} = :zip.create(String.to_charlist(path), files)
    :ok
  end
end

Substance.Workbook.main(System.argv())
